// CleanSight site — no dependencies.
(function () {
  // Consent-aware GA4 web measurement (G-WRFCQWFMNV):
  // - Outside EEA/UK/Switzerland: silent analytics-only measurement, zero banner friction.
  // - Inside EEA/UK/Switzerland: defaults denied (zero gtag script loaded) until explicit Accept via
  //   a whisper-quiet floating pill with equal Accept / Reject buttons. Never sends PII or user input.
  var gaId = document.documentElement.getAttribute('data-ga-id') || '';
  var metaPixelId = document.documentElement.getAttribute('data-meta-pixel-id') || '';
  var metaCapiUrl = document.documentElement.getAttribute('data-meta-capi-url') || '';
  var redditPixelId = document.documentElement.getAttribute('data-reddit-pixel-id') || '';
  var CONSENT_KEY = 'cs_analytics_consent_v1';
  var UTM_KEY = 'cs_utm_v1';
  var EEA_TZ = {
    'Europe/London':1,'Europe/Belfast':1,'Europe/Jersey':1,'Europe/Guernsey':1,'Europe/Isle_of_Man':1,
    'Europe/Dublin':1,'Europe/Paris':1,'Europe/Berlin':1,'Europe/Busingen':1,'Europe/Madrid':1,
    'Europe/Rome':1,'Europe/Amsterdam':1,'Europe/Brussels':1,'Europe/Vienna':1,'Europe/Zurich':1,
    'Europe/Stockholm':1,'Europe/Oslo':1,'Europe/Copenhagen':1,'Europe/Helsinki':1,'Europe/Warsaw':1,
    'Europe/Prague':1,'Europe/Budapest':1,'Europe/Athens':1,'Europe/Lisbon':1,'Europe/Bucharest':1,
    'Europe/Sofia':1,'Europe/Zagreb':1,'Europe/Bratislava':1,'Europe/Ljubljana':1,'Europe/Tallinn':1,
    'Europe/Riga':1,'Europe/Vilnius':1,'Europe/Luxembourg':1,'Europe/Malta':1,'Europe/Nicosia':1,
    'Europe/Vaduz':1,'Atlantic/Reykjavik':1,'Atlantic/Canary':1,'Atlantic/Madeira':1,'Atlantic/Azores':1,
    'Europe/Mariehamn':1,'Arctic/Longyearbyen':1
  };
  var safeStore = function (store, op, k, v) {
    try {
      if (op === 'get') return store.getItem(k);
      if (op === 'set') store.setItem(k, v);
      if (op === 'del') store.removeItem(k);
    } catch (_) {}
    return null;
  };
  var getRegionMode = function () {
    try {
      var q = new URLSearchParams(window.location.search).get('cs_region');
      if (q === 'eea') return true;
      if (q === 'row') return false;
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return !!EEA_TZ[tz];
    } catch (_) { return false; }
  };
  var captureAttribution = function () {
    var attr = {};
    try {
      var prev = safeStore(window.sessionStorage, 'get', UTM_KEY);
      if (prev) attr = JSON.parse(prev) || {};
      var sp = new URLSearchParams(window.location.search);
      ['utm_source','utm_medium','utm_campaign','utm_content','gclid','fbclid','rdt_cid'].forEach(function (k) {
        var val = sp.get(k);
        if (val) attr[k] = val.slice(0, k === 'fbclid' ? 500 : ((k === 'gclid' || k === 'rdt_cid') ? 200 : 64));
      });
      if (Object.keys(attr).length) safeStore(window.sessionStorage, 'set', UTM_KEY, JSON.stringify(attr));
    } catch (_) {}
    return attr;
  };
  var pageAttr = captureAttribution();
  // Auto-hide Product Hunt / organic launch strips for paid Meta or Reddit ad visitors.
  if (pageAttr.utm_source && /meta|reddit/i.test(String(pageAttr.utm_source))) {
    var hideLaunchStrip = function () {
      document.querySelectorAll('.launch-strip, [data-paid-hide="true"]').forEach(function (el) {
        el.hidden = true;
        el.style.display = 'none';
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hideLaunchStrip);
    else hideLaunchStrip();
  }
  // Propagate external utm_source / utm_campaign / utm_content into Apple App Analytics ct= links
  // so web->App Store installs split cleanly per campaign & individual ad creative (<= 40 chars).
  var cleanSlug = function (val, maxLen) {
    return String(val || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, maxLen || 24).replace(/_+$/g, '');
  };
  var cleanMetaSlug = function (val, maxLen) {
    return String(val || '').trim().replace(/[^a-zA-Z0-9_.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, maxLen || 64).replace(/_+$/g, '');
  };
  var fitSlug = function (val, maxLen) {
    var lim = maxLen || 23;
    var norm = String(val || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!norm || norm.length <= lim) return norm;
    var parts = norm.split('_').filter(Boolean);
    var maxTail = Math.min(8, Math.max(4, Math.floor(lim / 2)));
    var tail = '';
    if (parts.length >= 2 && parts[parts.length - 1].length <= 3 && parts[parts.length - 2].length <= 4) {
      var cand2 = '_' + parts[parts.length - 2] + '_' + parts[parts.length - 1];
      if (cand2.length <= maxTail) tail = cand2;
    }
    if (!tail && parts.length >= 1 && parts[parts.length - 1].length <= Math.min(6, maxTail - 1)) {
      tail = '_' + parts[parts.length - 1];
    }
    if (!tail) {
      tail = '_' + norm.slice(-Math.min(5, maxTail - 1)).replace(/^_+/, '');
    }
    var headLen = Math.max(1, lim - tail.length);
    var head = norm.slice(0, headLen).replace(/_+$/g, '');
    return (head + tail).replace(/^_+|_+$/g, '').slice(0, lim).replace(/_+$/g, '');
  };
  if (pageAttr.utm_source || pageAttr.utm_campaign) {
    var srcSlug = cleanSlug(pageAttr.utm_source, 16);
    var campSlug = fitSlug(pageAttr.utm_campaign, 14);
    var campFullSlug = fitSlug(pageAttr.utm_campaign, 22);
    var contSlug = fitSlug(pageAttr.utm_content, 23);
    if (srcSlug || campSlug) {
      var rewriteStoreLinks = function () {
        document.querySelectorAll('a[href*="apps.apple.com/app/apple-store/"]').forEach(function (a) {
          try {
            var u = new URL(a.getAttribute('href'));
            var prevCt = (u.searchParams.get('ct') || 'web').replace(/^web_/, '');
            var nextCt;
            if (campSlug && contSlug) {
              nextCt = ('w_' + campSlug + '_' + contSlug).slice(0, 40).replace(/_+$/g, '');
            } else if (campFullSlug && srcSlug) {
              nextCt = ('web_' + srcSlug + '_' + campFullSlug).slice(0, 40).replace(/_+$/g, '');
            } else if (srcSlug) {
              nextCt = ('web_' + srcSlug + '_' + prevCt).slice(0, 40).replace(/_+$/g, '');
            } else {
              nextCt = ('web_' + campFullSlug).slice(0, 40).replace(/_+$/g, '');
            }
            u.searchParams.set('ct', nextCt);
            a.setAttribute('href', u.toString());
          } catch (_) {}
        });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', rewriteStoreLinks);
      else rewriteStoreLinks();
    }
  }
  var needsConsent = getRegionMode();
  var savedConsent = safeStore(window.localStorage, 'get', CONSENT_KEY);
  var analyticsActive = false;
  var gtagLoaded = false;
  var fbqLoaded = false;
  var rdtLoaded = false;

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }
  var loadGtagScript = function () {
    if (gtagLoaded || !gaId) return;
    gtagLoaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
    document.head.appendChild(s);
  };
  var readCookie = function (name) {
    try {
      var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
      return m ? decodeURIComponent(m[1]) : '';
    } catch (_) { return ''; }
  };
  var CS_CID_KEY = 'cs_cid_v1';
  var CS_EID_KEY = 'cs_eid_v1';
  var randomHex16 = function () {
    var hex = '';
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        var buf = new Uint8Array(8);
        window.crypto.getRandomValues(buf);
        for (var i = 0; i < buf.length; i++) hex += buf[i].toString(16).padStart(2, '0');
      }
    } catch (_) {}
    if (hex.length < 16) {
      hex = '';
      while (hex.length < 16) hex += Math.floor(Math.random() * 16).toString(16);
    }
    return hex.slice(0, 16);
  };
  var getClickId = function () {
    var existing = safeStore(window.sessionStorage, 'get', CS_CID_KEY);
    if (existing && /^cs_[0-9a-f]{16}$/.test(existing)) return existing;
    var cid = 'cs_' + randomHex16();
    safeStore(window.sessionStorage, 'set', CS_CID_KEY, cid);
    return cid;
  };
  var getExternalId = function () {
    if (!analyticsActive) return '';
    var existing = safeStore(window.localStorage, 'get', CS_EID_KEY);
    if (existing && /^cs_e_[0-9a-f]{16}$/.test(existing)) return existing;
    var eid = 'cs_e_' + randomHex16();
    safeStore(window.localStorage, 'set', CS_EID_KEY, eid);
    return eid;
  };
  var consentSyncHandlers = [];
  var cookieDomainSuffix = /(^|\.)cleansight\.ai$/i.test(window.location.hostname || '') ? ';domain=.cleansight.ai' : '';
  var cookieSecureSuffix = window.location.protocol === 'https:' ? ';Secure' : '';
  var getMetaIds = function () {
    if (!analyticsActive) return { fbc: '', fbp: '' };
    var fbc = readCookie('_fbc');
    if (pageAttr.fbclid) {
      var fc = String(pageAttr.fbclid).slice(0, 500);
      var candidate = 'fb.1.' + Date.now() + '.' + fc;
      if (!fbc || fbc.split('.').slice(3).join('.') !== fc) {
        fbc = candidate;
        try { document.cookie = '_fbc=' + encodeURIComponent(fbc) + ';path=/;max-age=7776000;SameSite=Lax' + cookieDomainSuffix + cookieSecureSuffix; } catch (_) {}
      }
    }
    var fbp = readCookie('_fbp');
    if (!fbp) {
      fbp = 'fb.1.' + Date.now() + '.' + Math.floor(1e9 + Math.random() * 9e9);
      try { document.cookie = '_fbp=' + encodeURIComponent(fbp) + ';path=/;max-age=7776000;SameSite=Lax' + cookieDomainSuffix + cookieSecureSuffix; } catch (_) {}
    }
    return { fbc: fbc, fbp: fbp };
  };
  var RC_WEB_CHECKOUT_URL = 'https://pay.rev.cat/rjczhqvtbcxdxecw/';
  var buildRcWebCheckoutUrl = function (opts) {
    try {
      var u = new URL(RC_WEB_CHECKOUT_URL);
      var ids = analyticsActive ? getMetaIds() : { fbc: '', fbp: '' };
      if (pageAttr.utm_source) {
        u.searchParams.set('utm_source', pageAttr.utm_source);
        var metaSrc = cleanMetaSlug(pageAttr.utm_source, 64);
        if (metaSrc) u.searchParams.set('metadata[utm_source]', metaSrc);
      }
      if (pageAttr.utm_medium) u.searchParams.set('utm_medium', pageAttr.utm_medium);
      if (pageAttr.utm_campaign) {
        u.searchParams.set('utm_campaign', pageAttr.utm_campaign);
        var metaCamp = cleanMetaSlug(pageAttr.utm_campaign, 64);
        if (metaCamp) u.searchParams.set('metadata[utm_campaign]', metaCamp);
      }
      if (pageAttr.utm_content) {
        u.searchParams.set('utm_content', pageAttr.utm_content);
        var metaCont = cleanMetaSlug(pageAttr.utm_content, 64);
        if (metaCont) u.searchParams.set('metadata[utm_content]', metaCont);
      }
      if (analyticsActive && ids.fbc) u.searchParams.set('metadata[fbc]', ids.fbc);
      if (analyticsActive && ids.fbp) u.searchParams.set('metadata[fbp]', ids.fbp);
      var extId = analyticsActive ? getExternalId() : '';
      if (extId) u.searchParams.set('metadata[external_id]', extId);
      if (pageAttr.gclid) u.searchParams.set('metadata[gclid]', pageAttr.gclid);
      if (pageAttr.rdt_cid) u.searchParams.set('metadata[rdt_cid]', pageAttr.rdt_cid);
      u.searchParams.set('metadata[cs_cid]', getClickId());
      var srcPath = (window.location.pathname || (opts && opts.defaultPath) || '/quiz/').slice(0, 64);
      u.searchParams.set('metadata[src_path]', srcPath);
      u.searchParams.set('metadata[lang]', (opts && opts.lang) || 'en');
      if (opts && opts.funnel) u.searchParams.set('metadata[funnel]', opts.funnel);
      return u.toString();
    } catch (_) {
      return RC_WEB_CHECKOUT_URL;
    }
  };
  var makeEventId = function (prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  };
  var sendMetaCapi = function (eventName, eventId, customData) {
    if (!analyticsActive || !metaCapiUrl || !eventName || !eventId) return;
    try {
      var ids = getMetaIds();
      var payload = {
        event_name: eventName,
        event_id: eventId,
        event_source_url: 'https://cleansight.ai' + (window.location.pathname || '/'),
      };
      if (ids.fbc) payload.fbc = ids.fbc;
      if (ids.fbp) payload.fbp = ids.fbp;
      var extId = getExternalId();
      if (extId) payload.external_id = extId;
      if (customData && customData.content_name) payload.content_name = String(customData.content_name).slice(0, 64);
      if (customData && customData.content_category) payload.content_category = String(customData.content_category).slice(0, 64);
      if (customData && typeof customData.value === 'number' && isFinite(customData.value)) payload.value = customData.value;
      if (customData && customData.currency) payload.currency = String(customData.currency).toUpperCase().slice(0, 3);
      if (eventName === 'InitiateCheckout') {
        payload.cs_cid = getClickId();
        if (pageAttr.rdt_cid) payload.rdt_cid = String(pageAttr.rdt_cid).slice(0, 200);
      }
      if (eventName === 'InitiateCheckout' || eventName === 'Lead') {
        if (pageAttr.utm_campaign) {
          var capiCamp = cleanMetaSlug(pageAttr.utm_campaign, 64);
          if (capiCamp) payload.utm_campaign = capiCamp;
        }
        if (pageAttr.utm_content) {
          var capiCont = cleanMetaSlug(pageAttr.utm_content, 64);
          if (capiCont) payload.utm_content = capiCont;
        }
      }
      var serialized = JSON.stringify(payload);
      var sent = false;
      if (navigator.sendBeacon) {
        try { sent = !!navigator.sendBeacon(metaCapiUrl, serialized); } catch (_) { sent = false; }
      }
      if (!sent && typeof window.fetch === 'function') {
        window.fetch(metaCapiUrl, { method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: serialized }).catch(function () {});
      }
    } catch (_) {}
  };
  var fireMetaEvent = function (eventName, customData, prefix) {
    if (!metaPixelId) return;
    var eid = makeEventId(prefix || 'ev');
    if (typeof window.fbq === 'function') {
      try {
        if (customData) window.fbq('track', eventName, customData, { eventID: eid });
        else window.fbq('track', eventName, {}, { eventID: eid });
      } catch (_) {}
    }
    sendMetaCapi(eventName, eid, customData);
  };
  var loadMetaPixel = function () {
    if (fbqLoaded || !metaPixelId) return;
    fbqLoaded = true;
    var booted = window.__csFbBoot && window.__csFbBoot.pixelId === metaPixelId;
    if (!booted) {
      if (typeof window.fbq !== 'function') {
        var n = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
        n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
        window.fbq = n;
        if (!window._fbq) window._fbq = n;
      }
      if (!document.querySelector('script[src*="connect.facebook.net/en_US/fbevents.js"]')) {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(s);
      }
      var initEid = getExternalId();
      try {
        if (initEid) window.fbq('init', metaPixelId, { external_id: initEid });
        else window.fbq('init', metaPixelId);
      } catch (_) {}
      fireMetaEvent('PageView', null, 'pv');
    }
    var pth = window.location.pathname || '/';
    if (pth.indexOf('/quiz') !== -1 || pth.indexOf('/rescue') !== -1 || pth.indexOf('/whatsapp-storage') !== -1 || pth.indexOf('/icloud-vs-clean') !== -1) {
      var vcName = pth.indexOf('/rescue') !== -1
        ? 'web2app_rescue'
        : (pth.indexOf('/whatsapp-storage') !== -1
          ? 'whatsapp_storage_audit'
          : (pth.indexOf('/icloud-vs-clean') !== -1 ? 'icloud_vs_clean_calc' : 'web2app_quiz'));
      fireMetaEvent('ViewContent', { content_name: vcName, content_category: 'storage_diagnostic' }, 'vc');
    }
  };
  var fireRedditEvent = function (eventName, prefix) {
    if (!redditPixelId || typeof window.rdt !== 'function') return;
    try {
      window.rdt('track', eventName, { conversionId: makeEventId(prefix || 'rev') });
    } catch (_) {}
  };
  var loadRedditPixel = function () {
    if (rdtLoaded || !redditPixelId) return;
    rdtLoaded = true;
    var booted = window.__csRdtBoot && window.__csRdtBoot.pixelId === redditPixelId;
    if (!booted) {
      if (typeof window.rdt !== 'function') {
        var q = window.rdt = function () { q.sendEvent ? q.sendEvent.apply(q, arguments) : q.callQueue.push(arguments); };
        q.callQueue = [];
      }
      if (!document.querySelector('script[src*="redditstatic.com/ads/pixel.js"]')) {
        var rs = document.createElement('script');
        rs.async = true;
        rs.src = 'https://www.redditstatic.com/ads/pixel.js?pixel_id=' + encodeURIComponent(redditPixelId);
        document.head.appendChild(rs);
      }
      try { window.rdt('init', redditPixelId); } catch (_) {}
      fireRedditEvent('PageVisit', 'rpv');
    }
    var pth = window.location.pathname || '/';
    if (pth.indexOf('/quiz') !== -1 || pth.indexOf('/rescue') !== -1 || pth.indexOf('/whatsapp-storage') !== -1 || pth.indexOf('/icloud-vs-clean') !== -1) {
      fireRedditEvent('ViewContent', 'rvc');
    }
  };
  var enableAnalytics = function (isUpdate) {
    if (!gaId && !metaPixelId && !redditPixelId) return;
    if (gaId) {
      if (isUpdate) {
        window.gtag('consent', 'update', {
          analytics_storage: 'granted',
          ad_storage: 'granted',
          ad_user_data: 'granted',
          ad_personalization: 'denied'
        });
      } else {
        window.gtag('consent', 'default', {
          analytics_storage: 'granted',
          ad_storage: 'granted',
          ad_user_data: 'granted',
          ad_personalization: 'denied'
        });
      }
    }
    if (!analyticsActive) {
      analyticsActive = true;
      if (gaId) {
        window.gtag('js', new Date());
        window.gtag('config', gaId, {
          anonymize_ip: true,
          allow_google_signals: false,
          allow_ad_personalization_signals: false,
          transport_type: 'beacon'
        });
        loadGtagScript();
      }
      loadMetaPixel();
      loadRedditPixel();
    }
    for (var hi = 0; hi < consentSyncHandlers.length; hi++) {
      try { consentSyncHandlers[hi](); } catch (_) {}
    }
  };
  var trackEvent = function (name, params) {
    if (!analyticsActive) return;
    var payload = {
      page_lang: document.documentElement.lang === 'ar' ? 'ar' : 'en',
      page_path: (window.location.pathname || '/').slice(0, 80),
      transport_type: 'beacon'
    };
    if (pageAttr.utm_source) payload.utm_source = pageAttr.utm_source;
    if (pageAttr.utm_campaign) payload.utm_campaign = pageAttr.utm_campaign;
    if (pageAttr.utm_content) payload.utm_content = pageAttr.utm_content;
    if (params) {
      Object.keys(params).forEach(function (k) {
        if (params[k] !== undefined && params[k] !== null && params[k] !== '') payload[k] = params[k];
      });
    }
    if (gaId) {
      try { window.gtag('event', name, payload); } catch (_) {}
    }
    if (metaPixelId) {
      try {
        if (name === 'web_tool_used' && payload.tool_name === 'web2app_quiz' && payload.action === 'complete') {
          fireMetaEvent('ViewContent', { content_name: 'web2app_quiz_complete', content_category: 'quiz' }, 'vc');
        } else if (name === 'web_cta_click' && payload.cta_target === 'web_checkout') {
          if (!safeStore(window.sessionStorage, 'get', 'cs_meta_ic_fired_v1')) {
            safeStore(window.sessionStorage, 'set', 'cs_meta_ic_fired_v1', '1');
            fireMetaEvent('InitiateCheckout', { content_name: 'rc_web_billing', content_category: 'web_checkout', value: 2.99, currency: 'USD' }, 'ic');
          }
          if (!safeStore(window.sessionStorage, 'get', 'cs_meta_lead_fired_v1')) {
            safeStore(window.sessionStorage, 'set', 'cs_meta_lead_fired_v1', '1');
            fireMetaEvent('Lead', { content_name: payload.track_id || 'web_checkout', content_category: 'web_checkout' }, 'ld');
          }
        } else if (name === 'web_cta_click' && (payload.cta_target === 'app_store' || payload.cta_target === 'offer_code')) {
          if (!safeStore(window.sessionStorage, 'get', 'cs_meta_lead_fired_v1')) {
            safeStore(window.sessionStorage, 'set', 'cs_meta_lead_fired_v1', '1');
            fireMetaEvent('Lead', { content_name: payload.track_id || payload.cta_target, content_category: payload.cta_target }, 'ld');
          }
        }
      } catch (_) {}
    }
    if (redditPixelId && typeof window.rdt === 'function') {
      try {
        if (name === 'web_tool_used' && payload.tool_name === 'web2app_quiz' && payload.action === 'complete') {
          fireRedditEvent('ViewContent', 'rvc');
        } else if (name === 'web_cta_click' && (payload.cta_target === 'app_store' || payload.cta_target === 'offer_code' || payload.cta_target === 'web_checkout')) {
          if (!safeStore(window.sessionStorage, 'get', 'cs_rdt_lead_fired_v1')) {
            safeStore(window.sessionStorage, 'set', 'cs_rdt_lead_fired_v1', '1');
            fireRedditEvent('Lead', 'rld');
          }
        }
      } catch (_) {}
    }
  };
  var showConsentBar = function () {
    if (document.getElementById('csConsentBar')) return;
    var isArUi = document.documentElement.lang === 'ar';
    var bar = document.createElement('aside');
    bar.id = 'csConsentBar';
    bar.className = 'cs-consent';
    bar.setAttribute('aria-label', isArUi ? 'تفضيلات ملفات الارتباط' : 'Cookie preferences');
    bar.innerHTML = isArUi
      ? '<p>نستخدم ملفات ارتباط للإحصائيات وقياس الحملات لتحسين الموقع. <a href="/cookies/">التفاصيل</a></p><div class="cs-consent-actions"><button type="button" class="cs-cbtn" id="csConsentReject">رفض</button><button type="button" class="cs-cbtn" id="csConsentAccept">قبول</button></div>'
      : '<p>Analytics and ad measurement cookies help improve this site and campaigns. <a href="/cookies/">Details</a></p><div class="cs-consent-actions"><button type="button" class="cs-cbtn" id="csConsentReject">Reject</button><button type="button" class="cs-cbtn" id="csConsentAccept">Accept</button></div>';
    document.body.appendChild(bar);
    var close = function () { if (bar.parentNode) bar.parentNode.removeChild(bar); };
    bar.querySelector('#csConsentAccept').addEventListener('click', function () {
      safeStore(window.localStorage, 'set', CONSENT_KEY, 'granted');
      close();
      enableAnalytics(true);
    });
    bar.querySelector('#csConsentReject').addEventListener('click', function () {
      safeStore(window.localStorage, 'set', CONSENT_KEY, 'denied');
      close();
    });
  };

  if (gaId) {
    if (!needsConsent || savedConsent === 'granted') {
      enableAnalytics(false);
    } else {
      window.gtag('consent', 'default', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
      if (savedConsent !== 'denied') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showConsentBar);
        else showConsentBar();
      }
    }
  }
  window.__csAnalytics = {
    resetConsent: function () {
      safeStore(window.localStorage, 'del', CONSENT_KEY);
      showConsentBar();
    },
    state: function () {
      return { gaId: gaId, metaPixelId: metaPixelId, redditPixelId: redditPixelId, needsConsent: needsConsent, savedConsent: safeStore(window.localStorage, 'get', CONSENT_KEY), analyticsActive: analyticsActive };
    }
  };

  // Click tracking for App Store CTAs, offer code links, and stable data-track controls (zero PII).
  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('a, button') : null;
    if (!target) return;
    if (target.id === 'csConsentAccept' || target.id === 'csConsentReject') return;
    if (target.id === 'csResetConsentBtn') {
      ev.preventDefault();
      window.__csAnalytics.resetConsent();
      return;
    }
    var href = target.tagName === 'A' ? (target.getAttribute('href') || '') : '';
    var trackId = target.getAttribute('data-track') || target.id || '';
    if (href.indexOf('apps.apple.com') !== -1 || href.indexOf('pay.rev.cat') !== -1) {
      var isWebCheckout = href.indexOf('pay.rev.cat') !== -1;
      var isOffer = !isWebCheckout && href.indexOf('/redeem') !== -1;
      trackEvent('web_cta_click', {
        track_id: trackId || (isWebCheckout ? 'quiz_web_checkout' : (isOffer ? 'offer_code_link' : 'app_store_link')),
        cta_target: isWebCheckout ? 'web_checkout' : (isOffer ? 'offer_code' : 'app_store')
      });
      var isSameTab = (target.getAttribute('target') || '').toLowerCase() !== '_blank';
      var isPrimaryClick = (ev.button === 0 || ev.button === undefined) && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey;
      if (!ev.defaultPrevented && isSameTab && isPrimaryClick && analyticsActive && ((metaPixelId && typeof window.fbq === 'function') || (redditPixelId && typeof window.rdt === 'function') || isWebCheckout)) {
        ev.preventDefault();
        var destUrl = target.href || href;
        window.setTimeout(function () {
          window.location.href = destUrl;
        }, 120);
      }
    } else if (
      trackId &&
      !target.classList.contains('sample-chip') &&
      !target.classList.contains('quiz-curr-pill') &&
      !target.classList.contains('rescue-tab') &&
      !target.classList.contains('panic-pill') &&
      !target.classList.contains('wa-chip') &&
      !target.classList.contains('ic-chip') &&
      trackId !== 'scam_check_submit' &&
      trackId !== 'icloud_receipt_png' &&
      trackId !== 'icloud_share_x' &&
      trackId !== 'quiz_copy_deals2027' &&
      trackId !== 'rescue_copy_deals2027'
    ) {
      trackEvent('web_cta_click', {
        track_id: trackId,
        cta_target: href.indexOf('/tools') !== -1 || href.indexOf('/scam-check') !== -1 || href.indexOf('/whatsapp-storage') !== -1 || href.indexOf('/icloud-vs-clean') !== -1 ? 'tool' : 'internal'
      });
    }
  });

  // Mobile menu
  var header = document.getElementById('header');
  var btn = document.getElementById('menuBtn');
  if (btn) btn.addEventListener('click', function () {
    var open = header.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || {};
  var lite = reduce || conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
  var hasIO = 'IntersectionObserver' in window;

  // Reveal on scroll
  var items = document.querySelectorAll('.reveal');
  if (reduce || !hasIO) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  // Motion: each <video class="motion"> shows its poster until it is close to the
  // screen. Then the file is attached once, it plays while visible and pauses when
  // it is not. Reduced motion, Save-Data and 2G keep the poster and download nothing.
  var videos = document.querySelectorAll('video.motion[data-src]');
  if (videos.length && !lite && hasIO) {
    var play = function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    var attach = function (v) {
      if (v.dataset.on) return;
      v.dataset.on = '1';
      v.src = v.dataset.src;
      v.load();
    };
    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { attach(e.target); near.unobserve(e.target); } });
    }, { rootMargin: '300px 0px' });
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        v.dataset.vis = e.isIntersecting ? '1' : '';
        if (!v.dataset.on) return;
        if (e.isIntersecting) play(v); else v.pause();
      });
    }, { threshold: 0.15 });
    videos.forEach(function (v) {
      v.addEventListener('canplay', function () { if (v.dataset.vis) play(v); });
      seen.observe(v);
      if (v.hasAttribute('data-eager')) {
        // the hero waits for the page to finish loading so it never delays the text
        var start = function () { attach(v); };
        if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
      } else {
        near.observe(v);
      }
    });
    document.addEventListener('visibilitychange', function () {
      videos.forEach(function (v) {
        if (!v.dataset.on) return;
        if (document.hidden) v.pause(); else if (v.dataset.vis) play(v);
      });
    });
  }

  // Shared clipboard copy helper with WKWebView textarea + execCommand fallback.
  // Only reports success when copy actually succeeds; otherwise cleanly selects the code text.
  var copyTextWithFallback = function (text, fallbackSelectEl, onResult) {
    var runFallback = function () {
      var ok = false;
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        ta.style.fontSize = '16px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        if (typeof ta.setSelectionRange === 'function') ta.setSelectionRange(0, text.length);
        ok = !!(document.execCommand && document.execCommand('copy'));
        ta.remove();
      } catch (_) {
        ok = false;
      }
      if (!ok && fallbackSelectEl && window.getSelection && document.createRange) {
        try {
          var range = document.createRange();
          range.selectNodeContents(fallbackSelectEl);
          var sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch (_) {}
      }
      if (typeof onResult === 'function') onResult(ok);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        var p = navigator.clipboard.writeText(text);
        if (p && typeof p.then === 'function') {
          p.then(function () { if (typeof onResult === 'function') onResult(true); }, runFallback);
          return;
        }
      } catch (_) {}
    }
    runFallback();
  };

  // Sticky download bar on phones: hidden while hero/close button is on screen,
  // or shown after 180px scroll on SEO guides & free-tool pages.
  // Always auto-hides when a form field has focus or the software keyboard shrinks visualViewport.
  var bar = document.getElementById('stickyCta');
  var heroCta = document.getElementById('heroCta');
  var closeCta = document.getElementById('closeCta');
  if (bar) {
    var link = bar.querySelector('a');
    var barWanted = false;
    var isKeyboardOpen = function () {
      var ae = document.activeElement;
      if (ae && ae.tagName) {
        var tag = ae.tagName.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable) return true;
      }
      try {
        if (window.visualViewport && window.innerHeight > 0 && window.visualViewport.height < window.innerHeight * 0.78) {
          return true;
        }
      } catch (_) {}
      return false;
    };
    var applyBar = function () {
      var kbd = isKeyboardOpen();
      var show = barWanted && !kbd;
      bar.classList.toggle('is-kbd-hidden', kbd);
      bar.classList.toggle('show', show);
      var cBar = document.getElementById('csConsentBar');
      if (cBar) cBar.classList.toggle('lifted', show);
      if (link) {
        if (show) link.removeAttribute('tabindex'); else link.setAttribute('tabindex', '-1');
      }
    };
    var setBar = function (show) {
      barWanted = !!show;
      applyBar();
    };
    document.addEventListener('focusin', applyBar);
    document.addEventListener('focusout', function () { window.setTimeout(applyBar, 0); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', applyBar);
      window.visualViewport.addEventListener('scroll', applyBar);
    }
    if (heroCta && hasIO) {
      var onScreen = { hero: true, close: false };
      var update = function () { setBar(!onScreen.hero && !onScreen.close); };
      var watch = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.target === heroCta) onScreen.hero = e.isIntersecting;
          else onScreen.close = e.isIntersecting;
        });
        update();
      });
      var heroVisual = document.querySelector('.hero-visual');
      if (heroCta.offsetParent === null && heroVisual) heroCta = heroVisual;
      watch.observe(heroCta);
      if (closeCta) watch.observe(closeCta);
    } else {
      var closeVisible = false;
      var onScroll = function () { setBar(window.scrollY > 180 && !closeVisible); };
      if (closeCta && hasIO) {
        new IntersectionObserver(function (entries) {
          closeVisible = entries.some(function (e) { return e.isIntersecting; });
          onScroll();
        }).observe(closeCta);
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  // Zero-server Private Password Breach Checker (k-anonymity 5-char SHA-1 prefix only).
  var breachForm = document.getElementById('breachForm');
  if (breachForm && window.crypto && window.crypto.subtle) {
    var pwInput = document.getElementById('breachInput');
    var pwBtn = document.getElementById('breachBtn');
    var pwOut = document.getElementById('breachResult');
    var isAr = document.documentElement.lang === 'ar';
    var clearPw = function () { if (pwInput) pwInput.value = ''; };
    window.addEventListener('pagehide', clearPw);
    window.addEventListener('beforeunload', clearPw);

    breachForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var raw = pwInput ? pwInput.value : '';
      if (!raw) return;
      trackEvent('web_tool_used', { tool_name: 'password_breach', action: 'run' });
      pwBtn.disabled = true;
      pwOut.className = 'tool-result';
      pwOut.textContent = isAr ? 'جارٍ فحص البادئة المشفّرة محليًا...' : 'Checking 5-character SHA-1 prefix locally...';

      var bytes = new TextEncoder().encode(raw);
      window.crypto.subtle.digest('SHA-1', bytes).then(function (buf) {
        var hex = Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('').toUpperCase();
        var prefix = hex.slice(0, 5);
        var suffix = hex.slice(5);
        return fetch('https://api.pwnedpasswords.com/range/' + prefix, {
          headers: { 'Add-Padding': 'true' }
        }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.text();
        }).then(function (text) {
          var count = 0;
          text.split(/\r?\n/).forEach(function (line) {
            var parts = line.split(':');
            if (parts[0] && parts[0].trim().toUpperCase() === suffix) {
              count = parseInt(parts[1], 10) || 0;
            }
          });
          if (count > 0) {
            pwOut.className = 'tool-result is-warn';
            pwOut.innerHTML = isAr
              ? '<strong>ظهرت كلمة المرور هذه في تسريبات سابقة (' + count.toLocaleString('en-US') + ' مرة).</strong><span class="fine">غيّرها فورًا في أي حساب يستخدمها. لم تغادر كلمة المرور جهازك؛ أُرسلت أول 5 أحرف فقط من بصمة SHA-1.</span>'
              : '<strong>Found in known data breaches (' + count.toLocaleString('en-US') + ' times).</strong><span class="fine">Change this password wherever you reuse it. Your raw password never left this browser — only a 5-character SHA-1 prefix was sent.</span>';
          } else {
            pwOut.className = 'tool-result is-ok';
            pwOut.innerHTML = isAr
              ? '<strong>لم تظهر في قاعدة التسريبات المعروفة.</strong><span class="fine">تحقق محلي بالكامل عبر بادئة SHA-1 من 5 أحرف فقط. احتفظ بها فريدة لكل حساب.</span>'
              : '<strong>Not found in known public breaches.</strong><span class="fine">Verified locally using only a 5-character SHA-1 prefix. Keep using a unique password per account.</span>';
          }
        });
      }).catch(function () {
        pwOut.className = 'tool-result';
        pwOut.textContent = isAr
          ? 'تعذّر الاتصال بقاعدة الفحص حاليًا. حاول مجددًا بعد لحظات.'
          : 'Could not reach the breach range list right now. Please try again in a moment.';
      }).finally(function () {
        pwBtn.disabled = false;
      });
    });
  }

  // Interactive iPhone Storage Savings Estimator (conservative illustrative estimates only).
  var estForm = document.getElementById('estimatorForm');
  if (estForm) {
    var photosEl = document.getElementById('estPhotos');
    var videosEl = document.getElementById('estVideos');
    var shotsEl = document.getElementById('estShots');
    var photosVal = document.getElementById('estPhotosVal');
    var videosVal = document.getElementById('estVideosVal');
    var shotsVal = document.getElementById('estShotsVal');
    var totalEl = document.getElementById('estTotal');
    var dupGbEl = document.getElementById('estDupGb');
    var vidGbEl = document.getElementById('estVidGb');
    var shotGbEl = document.getElementById('estShotGb');
    var dupBar = document.getElementById('estDupBar');
    var vidBar = document.getElementById('estVidBar');
    var shotBar = document.getElementById('estShotBar');
    var isArEst = document.documentElement.lang === 'ar';

    var fmtGb = function (v) { return v.toFixed(1) + (isArEst ? ' جيجا' : ' GB'); };
    var recalc = function () {
      var p = Number(photosEl.value) || 0;
      var v = Number(videosEl.value) || 0;
      var s = Number(shotsEl.value) || 0;
      photosVal.textContent = p.toLocaleString('en-US');
      videosVal.textContent = v.toLocaleString('en-US');
      shotsVal.textContent = s.toLocaleString('en-US');

      // Conservative illustrative model: ~16% duplicate/similar/blurry photos (~3.2 MB avg),
      // ~45% compression/trim savings on large videos (~115 MB avg), ~60% old screenshots (~1.6 MB avg).
      var dupGb = (p * 0.16 * 3.2) / 1024;
      var vidGb = (v * 0.45 * 115) / 1024;
      var shotGb = (s * 0.60 * 1.6) / 1024;
      var total = Math.max(0.1, dupGb + vidGb + shotGb);
      var low = Math.max(0.1, total * 0.75);
      var high = total * 1.25;

      totalEl.textContent = isArEst
        ? low.toFixed(1) + ' – ' + high.toFixed(1) + ' جيجا تقديريًا'
        : low.toFixed(1) + ' – ' + high.toFixed(1) + ' GB est.';
      dupGbEl.textContent = fmtGb(dupGb);
      vidGbEl.textContent = fmtGb(vidGb);
      shotGbEl.textContent = fmtGb(shotGb);
      dupBar.style.width = Math.min(100, Math.round((dupGb / total) * 100)) + '%';
      vidBar.style.width = Math.min(100, Math.round((vidGb / total) * 100)) + '%';
      shotBar.style.width = Math.min(100, Math.round((shotGb / total) * 100)) + '%';
    };
    var estTracked = false;
    [photosEl, videosEl, shotsEl].forEach(function (el) {
      if (el) el.addEventListener('input', function () {
        recalc();
        if (!estTracked) {
          estTracked = true;
          trackEvent('web_tool_used', { tool_name: 'storage_estimator', action: 'adjust' });
        }
      });
    });
    recalc();
  }

  // Interactive iCloud+ vs CleanSight Cost Calculator (public Apple iCloud+ prices vs CleanSight Lifetime).
  var icForm = document.getElementById('icloudCalcForm');
  if (icForm) {
    var curEl = document.getElementById('icCurrency');
    var tierEl = document.getElementById('icTier');
    var yrsEl = document.getElementById('icYears');
    var yrsVal = document.getElementById('icYearsVal');
    var cloudTotalEl = document.getElementById('icCloudTotal');
    var cloudSubEl = document.getElementById('icCloudSub');
    var cleanTotalEl = document.getElementById('icCleanTotal');
    var savingsEl = document.getElementById('icSavings');
    var isArCalc = document.documentElement.lang === 'ar';
    var prices = {
      USD: { sym: '$', after: false, '200gb': 2.99, '2tb': 9.99, lifetime: 69.99 },
      SAR: { sym: ' SAR', after: true, '200gb': 12.99, '2tb': 44.99, lifetime: 149.99 },
      AED: { sym: ' AED', after: true, '200gb': 11.99, '2tb': 39.99, lifetime: 249.99 },
      QAR: { sym: ' QAR', after: true, '200gb': 10.99, '2tb': 36.99, lifetime: 249.99 },
      GBP: { sym: '£', after: false, '200gb': 2.99, '2tb': 8.99, lifetime: 69.99 },
      CAD: { sym: 'CA$', after: false, '200gb': 3.99, '2tb': 12.99, lifetime: 99.99 },
      AUD: { sym: 'A$', after: false, '200gb': 4.49, '2tb': 14.99, lifetime: 109.99 },
      NZD: { sym: 'NZ$', after: false, '200gb': 4.99, '2tb': 16.99, lifetime: 119.99 }
    };
    var fmtMoney = function (n, cfg) {
      var s = n.toFixed(2);
      return cfg.after ? s + cfg.sym : cfg.sym + s;
    };
    var icSharePngBtn = document.getElementById('icSharePngBtn');
    var icShareXBtn = document.getElementById('icShareXBtn');
    var icShareStatus = document.getElementById('icShareStatus');
    var icDynamicCta = document.getElementById('icDynamicCta');
    var currentIc = { cfg: prices.USD, monthly: 2.99, yrs: 5, months: 60, cloudTotal: 179.4, diff: 109.41, tierLabel: 'iCloud+ 200 GB' };

    var recalcIc = function () {
      var cfg = prices[curEl.value] || prices.USD;
      var monthly = cfg[tierEl.value] || cfg['200gb'];
      var yrs = Number(yrsEl.value) || 5;
      var months = yrs * 12;
      var cloudTotal = monthly * months;
      var diff = cloudTotal - cfg.lifetime;
      var tierLabel = tierEl.options && tierEl.selectedIndex >= 0 ? tierEl.options[tierEl.selectedIndex].text : tierEl.value;
      currentIc = { cfg: cfg, monthly: monthly, yrs: yrs, months: months, cloudTotal: cloudTotal, diff: diff, tierLabel: tierLabel };
      yrsVal.textContent = isArCalc
        ? (yrs === 1 ? 'سنة واحدة' : yrs + ' سنوات')
        : (yrs === 1 ? '1 year' : yrs + ' years');
      cloudTotalEl.textContent = fmtMoney(cloudTotal, cfg);
      cloudSubEl.textContent = isArCalc
        ? fmtMoney(monthly, cfg) + ' شهريًا × ' + months + ' شهرًا'
        : fmtMoney(monthly, cfg) + '/mo × ' + months + ' months';
      cleanTotalEl.textContent = fmtMoney(cfg.lifetime, cfg);
      savingsEl.textContent = diff > 0
        ? fmtMoney(diff, cfg)
        : (isArCalc ? 'وفّر مساحتك المحلية' : 'Pays back in Year 2');
      if (icDynamicCta) {
        if (diff > 0) {
          icDynamicCta.textContent = isArCalc
            ? ('وفّر ' + fmtMoney(diff, cfg) + ' — فرّغ مساحة آيفونك')
            : ('Save ' + fmtMoney(diff, cfg) + ' — Free Up Your iPhone');
        } else {
          icDynamicCta.textContent = isArCalc
            ? 'افحص مساحة آيفونك مجانًا'
            : 'Scan Your iPhone Storage Free';
        }
      }
    };
    var icTracked = false;
    [curEl, tierEl, yrsEl].forEach(function (el) {
      if (el) {
        var onIc = function () {
          recalcIc();
          if (!icTracked) {
            icTracked = true;
            trackEvent('web_tool_used', { tool_name: 'icloud_calc', action: 'adjust' });
          }
        };
        el.addEventListener('input', onIc);
        el.addEventListener('change', onIc);
      }
    });
    recalcIc();

    var renderReceiptCanvas = function (st) {
      var c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1350;
      var ctx = c.getContext('2d');
      var g = ctx.createLinearGradient(0, 0, 1080, 1350);
      g.addColorStop(0, '#2E6CFF');
      g.addColorStop(1, '#1CC4EA');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1350);

      // Card surface
      var r = 44;
      var x = 76, y = 110, w = 928, h = 1130;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();

      var rtl = isArCalc;
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      var padX = rtl ? (x + w - 68) : (x + 68);
      var fontFam = rtl ? '"IBM Plex Sans Arabic", -apple-system, sans-serif' : '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';

      ctx.fillStyle = '#2E6CFF';
      ctx.font = '700 28px ' + fontFam;
      ctx.fillText(rtl ? 'CLEANSIGHT · فاتورة مقارنة سريعة' : 'CLEANSIGHT · STORAGE TAX RECEIPT', padX, y + 86);

      ctx.fillStyle = '#0F172A';
      ctx.font = '800 54px ' + fontFam;
      ctx.fillText(
        rtl ? ('تكلفة iCloud+ خلال ' + st.yrs + ' سنوات') : (st.yrs + '-Year iCloud+ Storage Bill'),
        padX, y + 168
      );

      ctx.fillStyle = '#475569';
      ctx.font = '500 30px ' + fontFam;
      ctx.fillText(st.tierLabel + (rtl ? ' · أسعار المتجر الرسمية' : ' · Public App Store pricing'), padX, y + 224);

      // Dashed divider
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(x + 60, y + 276);
      ctx.lineTo(x + w - 60, y + 276);
      ctx.stroke();
      ctx.setLineDash([]);

      // Row 1: iCloud+
      ctx.fillStyle = '#64748B';
      ctx.font = '600 28px ' + fontFam;
      ctx.fillText(rtl ? ('اشتراك iCloud+ (' + st.months + ' شهرًا)') : ('iCloud+ recurring (' + st.months + ' months)'), padX, y + 356);
      ctx.fillStyle = '#DC2626';
      ctx.font = '800 72px ' + fontFam;
      ctx.fillText(fmtMoney(st.cloudTotal, st.cfg), padX, y + 442);

      // Row 2: CleanSight Lifetime
      ctx.fillStyle = '#64748B';
      ctx.font = '600 28px ' + fontFam;
      ctx.fillText(rtl ? 'CleanSight مدى الحياة (دفعة واحدة · حتى 6 أجهزة)' : 'CleanSight Lifetime (pay once · up to 6 family iPhones)', padX, y + 556);
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 72px ' + fontFam;
      ctx.fillText(fmtMoney(st.cfg.lifetime, st.cfg), padX, y + 642);

      // Highlight box: Savings
      ctx.fillStyle = '#ECFDF5';
      ctx.fillRect(x + 56, y + 710, w - 112, 210);
      ctx.fillStyle = '#047857';
      ctx.font = '700 28px ' + fontFam;
      ctx.fillText(rtl ? 'الفرق الذي يمكنك توفيره' : 'ESTIMATED SAVINGS', padX, y + 772);
      ctx.fillStyle = '#059669';
      ctx.font = '800 84px ' + fontFam;
      ctx.fillText(st.diff > 0 ? fmtMoney(st.diff, st.cfg) : (rtl ? 'وفر مساحتك المحلية' : 'Pays back in Year 2'), padX, y + 872);

      // Footer
      ctx.fillStyle = '#334155';
      ctx.font = '600 26px ' + fontFam;
      ctx.fillText(
        rtl ? 'يشمل: تنظيف الصور + حاجب Safari + فلتر رسائل الاحتيال + خزنة Face ID' : 'Includes Photo Cleaner · Safari Blocker · Offline SMS Filter · Face ID Vault',
        padX, y + 998
      );
      ctx.fillStyle = '#2E6CFF';
      ctx.font = '700 30px ' + fontFam;
      ctx.fillText(rtl ? 'جرّب الحاسبة مجانًا: cleansight.ai/ar/tools' : 'Calculate yours free: cleansight.ai/tools', padX, y + 1068);
      return c;
    };

    if (icSharePngBtn) {
      icSharePngBtn.addEventListener('click', function () {
        trackEvent('web_tool_used', { tool_name: 'icloud_calc', action: 'receipt_png' });
        var canvas = renderReceiptCanvas(currentIc);
        var filename = 'cleansight-icloud-receipt-' + currentIc.yrs + 'yr.png';
        if (canvas.toBlob) {
          canvas.toBlob(function (blob) {
            if (!blob) return;
            var file = typeof File === 'function' ? new File([blob], filename, { type: 'image/png' }) : null;
            if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
              navigator.share({
                files: [file],
                title: isArCalc ? 'فاتورة iCloud+ مقابل CleanSight' : 'iCloud+ vs CleanSight Receipt'
              }).catch(function () {});
              return;
            }
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
            if (icShareStatus) {
              icShareStatus.textContent = isArCalc
                ? 'تم حفظ صورة الفاتورة بنجاح — جاهزة للمشاركة على X أو واتساب.'
                : 'Receipt PNG downloaded — ready to share on X or WhatsApp.';
            }
          }, 'image/png');
        }
      });
    }

    if (icShareXBtn) {
      icShareXBtn.addEventListener('click', function () {
        trackEvent('web_tool_used', { tool_name: 'icloud_calc', action: 'share_x' });
        var st = currentIc;
        var sav = st.diff > 0 ? fmtMoney(st.diff, st.cfg) : fmtMoney(st.cloudTotal, st.cfg);
        var text = isArCalc
          ? ('اشتراك ' + st.tierLabel + ' لـ ' + st.yrs + ' سنوات يكلف ' + fmtMoney(st.cloudTotal, st.cfg) + ' مقابل ' + fmtMoney(st.cfg.lifetime, st.cfg) + ' لـ CleanSight مدى الحياة (حتى 6 أجهزة عائلية — توفير ' + sav + ')! احسبها بنفسك:')
          : (st.yrs + ' years of ' + st.tierLabel + ' costs ' + fmtMoney(st.cloudTotal, st.cfg) + ' vs ' + fmtMoney(st.cfg.lifetime, st.cfg) + ' once for CleanSight Lifetime (up to 6 family iPhones — save ' + sav + '). Check yours:');
        var url = isArCalc ? 'https://cleansight.ai/ar/tools/' : 'https://cleansight.ai/tools/';
        window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url), '_blank', 'noopener,noreferrer');
      });
    }
  }

  // Offline EN + AR SMS Scam Checker (mirrors ios/CleanSightMessageFilter SMSFilterEngine.swift locally).
  var scamForm = document.getElementById('scamForm');
  if (scamForm) {
    var scamInput = document.getElementById('scamInput');
    var scamResult = document.getElementById('scamResult');
    var scamClearBtn = document.getElementById('scamClearBtn');
    var isArScam = document.documentElement.lang === 'ar';
    var clearScam = function () { if (scamInput) scamInput.value = ''; };
    window.addEventListener('pagehide', clearScam);
    window.addEventListener('beforeunload', clearScam);

    var normalizeText = function (input) {
      return input
        .replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(48 + c.charCodeAt(0) - 0x0660); })
        .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(48 + c.charCodeAt(0) - 0x06F0); })
        .replace(/[\u0622\u0623\u0625]/g, '\u0627')
        .replace(/\u0649/g, '\u064A')
        .replace(/[\u064B-\u0652]/g, '')
        .toLowerCase();
    };
    var urlRe = /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|xyz|top|vip|cc|click|link|info|online|shop|icu|site|me|ly|co|sa|ae|qa|uk)\/)/i;
    var shorteners = ['bit.ly/', 'tinyurl.com/', 't.co/', 'cutt.ly/', 'rb.gy/', 'shorturl.at/', 'is.gd/', 'rebrand.ly/', 'ow.ly/', 'goo.gl/', '.xyz/', '.top/', '.vip/', '.click/', '.icu/', '.buzz/', '.work/', '.loan/'];
    var highConf = [
      'تم ايقاف حسابك', 'تم تعليق حسابك', 'بطاقتك موقوفة', 'تجميد حسابك', 'تحديث بيانات ابشر',
      'تحديث بيانات البنك', 'تحديث بيانات البطاقة', 'تم ايقاف بطاقة مدى', 'شحنتك معلقة', 'شحنتك موقوفة',
      'رسوم جمركية غير مدفوعة', 'فزت بجائزة', 'مبروك ربحت',
      'your account has been suspended', 'your account will be locked', 'your card has been blocked',
      'unpaid customs fee', 'delivery attempt failed', 'package is held at warehouse',
      'unable to deliver your parcel', 'unpaid toll balance', 'claim your prize',
      'urgent action required to avoid suspension', 'verify your apple id immediately'
    ].map(normalizeText);
    var actionReq = ['click here', 'tap here', 'verify now', 'update now', 'pay now', 'اضغط هنا', 'حدث بياناتك', 'تفعيل الحساب', 'سدد الرسوم', 'اكد هويتك'].map(normalizeText);
    var impersonation = [
      'aramex', 'smsa', 'dhl', 'fedex', 'usps', 'royal mail', 'evri', 'post office',
      'absher', 'nafath', 'mada', 'alrajhi', 'snb', 'stc pay', 'qnb', 'emirates nbd',
      'ارامكس', 'سمسا', 'سبل', 'البريد السعودي', 'ابشر', 'نفاذ', 'مدى', 'الراجحي', 'الاهلي', 'بنك'
    ].map(normalizeText);
    var credLures = ['enter your otp', 'share your code', 'confirm your pin', 'update billing details', 'ادخل رمز التحقق', 'تحديث بيانات الدفع', 'كلمة المرور', 'الرقم السري'].map(normalizeText);
    var promoTerms = ['reply stop to opt out', 'text stop to unsubscribe', 'use promo code', 'limited time offer', 'flash sale', '% off today', 'للالغاء ارسل', 'كود الخصم', 'عرض لفترة محدودة', 'تخفيضات حتى'].map(normalizeText);
    var hasAny = function (list, s) { return list.some(function (p) { return s.indexOf(p) !== -1; }); };

    var inspectSms = function (raw) {
      var trimmed = (raw || '').trim();
      if (!trimmed) return;
      var norm = normalizeText(trimmed);
      var hasShort = hasAny(shorteners, norm);
      var hasUrl = urlRe.test(norm) || hasShort;
      var hitScam = hasAny(highConf, norm);
      var hitAction = hasAny(actionReq, norm);
      var hitImp = hasAny(impersonation, norm);
      var hitCred = hasAny(credLures, norm);
      var hitPromo = hasAny(promoTerms, norm);

      var reasons = [];
      if (hitScam) reasons.push(isArScam ? 'صيغة احتيال أو إيقاف حساب/شحنة عالية الخطورة' : 'High-confidence account-suspension, bank or parcel-fee scam phrase');
      if (hitImp) reasons.push(isArScam ? 'انتحال اسم بنك أو شركة شحن أو جهة حكومية' : 'Impersonation of a bank, parcel courier or government portal');
      if (hasShort) reasons.push(isArScam ? 'رابط مختصر أو نطاق مشبوه (.xyz / bit.ly / shorturl)' : 'Shortened or high-risk domain link (bit.ly / tinyurl / .xyz)');
      else if (hasUrl) reasons.push(isArScam ? 'يحتوي على رابط خارجي داخل رسالة عاجلة' : 'Contains an external clickable link');
      if (hitCred) reasons.push(isArScam ? 'طلب رمز تحقق OTP أو كلمة مرور أو بيانات دفع' : 'Requests an OTP verification code, PIN or payment details');
      if (hitAction) reasons.push(isArScam ? 'عبارة استعجال للضغط أو تحديث البيانات فورًا' : 'Urgent call-to-action pressure phrase');

      var verdict = 'allow';
      if ((hitScam && (hasUrl || hitAction)) || (hasShort && hitImp) || (hasUrl && hitCred)) {
        verdict = 'junk';
      } else if (hitPromo) {
        verdict = 'promotion';
      }

      var listHtml = reasons.length
        ? '<ul class="scam-signals">' + reasons.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>'
        : '';
      var pageStoreAnchor = document.querySelector('a[data-track="scam_check_appstore"]');
      var verdictStoreHref = (pageStoreAnchor && pageStoreAnchor.getAttribute('href')) || (
        isArScam
          ? 'https://apps.apple.com/app/apple-store/id6814124358?pt=128189834&ct=web_ar_scam_verdict&mt=8&ppid=05637560-c75e-43e3-8aec-3e1e2a436ad9'
          : 'https://apps.apple.com/app/apple-store/id6814124358?pt=128189834&ct=web_scam_verdict&mt=8&ppid=b27506ad-ff91-4871-90e8-16bb42a2c604'
      );
      var buildVerdictCta = function (primaryLabel) {
        return '<div class="calc-actions" style="margin-top:8px">' +
          '<a class="btn btn-primary btn-sm" href="' + verdictStoreHref + '" data-track="scam_verdict_cta">' + primaryLabel + '</a>' +
          '</div>';
      };

      if (verdict === 'junk') {
        scamResult.className = 'tool-result is-warn';
        scamResult.innerHTML = (isArScam
          ? '<strong>تحذير: احتيال عالي الخطورة (يُحظر تلقائيًا إلى الرسائل المزعجة في CleanSight)</strong><span class="fine">لا تضغط على الرابط ولا تشارك أي رمز تحقق. فحصنا هذه الرسالة محليًا — لم يُرفع أي نص للإنترنت.</span>'
          : '<strong>High-Risk Phishing / Junk (Automatically filtered to Junk by CleanSight)</strong><span class="fine">Do not tap the link or enter an OTP. Checked 100% locally in your browser — zero text uploaded.</span>') +
          listHtml +
          buildVerdictCta(isArScam ? 'احظر الاحتيال تلقائيًا على آيفونك' : 'Block Scams Automatically on iPhone');
      } else if (verdict === 'promotion') {
        scamResult.className = 'tool-result is-promo';
        scamResult.innerHTML = (isArScam
          ? '<strong>رسالة ترويجية / تسويقية (تُفرز تلقائيًا إلى العروض الترويجية)</strong><span class="fine">تطابق أنماط الحملات التسويقية دون مؤشرات تصيّد خطيرة. فحص محلي بالكامل.</span>'
          : '<strong>Promotional / Marketing SMS (Sorted into Promotions)</strong><span class="fine">Matches bulk promotional phrasing without high-risk phishing indicators. Checked 100% locally.</span>') +
          buildVerdictCta(isArScam ? 'افرز الرسائل الترويجية تلقائيًا على آيفونك' : 'Sort Promo Texts Offline on iPhone');
      } else {
        scamResult.className = 'tool-result is-ok';
        scamResult.innerHTML = (isArScam
          ? '<strong>لا توجد علامات احتيال مطابقة لقواعد الفلتر</strong><span class="fine">مع ذلك، تحقق دائمًا من المرسل قبل فتح أي رابط أو مشاركة رمز تحقق. فحص محلي بالكامل.</span>'
          : '<strong>No known phishing patterns matched</strong><span class="fine">Still verify the sender directly before opening unfamiliar links or sharing verification codes. Checked 100% locally.</span>') + listHtml;
      }
      return verdict;
    };

    scamForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var verdict = inspectSms(scamInput.value);
      if (verdict) trackEvent('web_tool_used', { tool_name: 'scam_check', action: 'run', result_class: verdict });
    });
    if (scamClearBtn) {
      scamClearBtn.addEventListener('click', function () {
        scamInput.value = '';
        scamResult.className = 'tool-result';
        scamResult.innerHTML = isArScam
          ? '<span class="fine">تظهر نتيجة الفحص هنا فورًا. نص رسالتك يبقى داخل جهازك ويُمسح تلقائيًا عند مغادرة الصفحة.</span>'
          : '<span class="fine">Result appears here instantly. Your text stays strictly in your browser and clears automatically when you leave this page.</span>';
        scamInput.focus();
      });
    }
    document.querySelectorAll('.sample-chip[data-sample]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        scamInput.value = chip.getAttribute('data-sample') || '';
        var verdict = inspectSms(scamInput.value);
        if (verdict) trackEvent('web_tool_used', { tool_name: 'scam_check', action: 'sample', result_class: verdict });
      });
    });
  }

  // Interactive 2-Tap Web-to-App Storage & Shield Diagnostic Quiz (/quiz/ & /ar/quiz/, zero PII).
  var quizApp = document.getElementById('quizApp');
  if (quizApp) {
    var isArQ = quizApp.getAttribute('data-lang') === 'ar' || document.documentElement.lang === 'ar';
    var qSteps = Array.prototype.slice.call(quizApp.querySelectorAll('.quiz-step'));
    var qBar = document.getElementById('quizBar');
    var qLabel = document.getElementById('quizStepLabel');
    var qAnswers = { pain: 'storage', size: 'medium' };
    var currentStep = '1';
    var calcTimer = null;
    // Stage 0 P0-4 Option A: Cold EN & AR traffic defaults to Free Scan on App Store
    // (6 Family iPhones, local currency, zero pay-before-scan shock).
    // Explicit ?checkout=web activates the clean honest USD 1-iPhone RevenueCat Apple Pay split-test variant.
    var WEB_CHECKOUT_DEFAULT = false;
    var isWebCheckoutMode = function () {
      try {
        var sp = new URLSearchParams(window.location.search || '');
        if (sp.get('checkout') === 'web') return true;
        if (sp.get('checkout') === 'app') return false;
      } catch (_) {}
      return WEB_CHECKOUT_DEFAULT;
    };
    var webModeQ = isWebCheckoutMode();
    var buildWebCheckoutUrl = function () {
      return buildRcWebCheckoutUrl({
        defaultPath: isArQ ? '/ar/quiz/' : '/quiz/',
        lang: isArQ ? 'ar' : 'en',
        funnel: 'quiz_' + qAnswers.pain + '_' + qAnswers.size
      });
    };
    var storeCtaEl = document.getElementById('quizStoreCta');
    var defaultAppStoreHref = storeCtaEl ? (storeCtaEl.getAttribute('href') || 'https://apps.apple.com/app/id6814124358') : 'https://apps.apple.com/app/id6814124358';
    var WEB_TERMS_TEXT_Q = isArQ
      ? 'عرض 7 أيام بـ \u2066$2.99\u2069 ثم \u2066$29.99\u2069/سنة (دولار USD · آيفون واحد · رابط تفعيل فوري عبر البريد)'
      : '$2.99 7-day pass → $29.99/yr (USD · 1 iPhone · instant email activation link)';

    if (webModeQ) {
      var qMinBadge = document.querySelector('.min-badge');
      if (qMinBadge) qMinBadge.textContent = isArQ ? 'يعمل دون إنترنت · Apple Pay' : 'Works Offline · Apple Pay';
      var s1Muted = quizApp.querySelector('.quiz-step[data-step="1"] .muted');
      if (s1Muted) s1Muted.textContent = isArQ ? 'بضغطتين فقط احسب توفيرك مقابل iCloud+ وجهّز عرض Apple Pay الفوري — دون رفع صورك.' : '2 quick taps to calculate your 5-year iCloud+ savings and instant USD Apple Pay pass — zero uploads.';
      var s2Muted = quizApp.querySelector('.quiz-step[data-step="2"] .muted');
      if (s2Muted) s2Muted.textContent = isArQ ? 'يُحسب التقدير داخل متصفحك فقط — مقارنة 5 سنوات بالدولار USD.' : 'Calculated strictly in your browser — 5-year comparison in USD.';
      var scMuted = quizApp.querySelector('.quiz-step[data-step="calc"] .muted');
      if (scMuted) scMuted.textContent = isArQ ? 'نجهّز مقارنة 5 سنوات وعرض Apple Pay الفوري بالدولار — بالكامل داخل متصفحك.' : 'Preparing your 5-year USD comparison and instant Apple Pay pass — 100% in your browser.';
    }

    var syncCheckoutMode = function () {
      if (!webModeQ || !storeCtaEl) return;
      var currentAppHref = storeCtaEl.getAttribute('href') || defaultAppStoreHref;
      if (currentAppHref.indexOf('apps.apple.com') !== -1) defaultAppStoreHref = currentAppHref;
      var currBar = document.getElementById('quizCurrencyBar');
      if (currBar) {
        currBar.hidden = true;
        currBar.style.display = 'none';
      }
      var webTermsEl = document.getElementById('quizWebTerms');
      if (webTermsEl) {
        webTermsEl.textContent = WEB_TERMS_TEXT_Q;
        webTermsEl.hidden = false;
      }
      storeCtaEl.setAttribute('href', buildWebCheckoutUrl());
      storeCtaEl.setAttribute('data-track', 'quiz_web_checkout');
      storeCtaEl.textContent = isArQ ? 'تفعيل Pro عبر Apple Pay' : 'Unlock Pro with Apple Pay';
      var chipEl = document.getElementById('quizCodeChip');
      if (chipEl && !chipEl.getAttribute('data-web-swapped')) {
        chipEl.setAttribute('data-web-swapped', '1');
        var label = isArQ ? 'أو افحص مجانًا (6 أجهزة):' : 'Or scan free (6 family iPhones):';
        var linkText = isArQ ? 'تحميل مجاني من App Store' : 'Download Free on App Store';
        chipEl.innerHTML = '<span class="quiz-code-text">' + label + '</span><a class="quiz-copy-btn" id="quizAppStoreFallback" data-track="quiz_appstore_fallback" href="' + defaultAppStoreHref + '">' + linkText + '</a>';
      } else {
        var fb = document.getElementById('quizAppStoreFallback');
        if (fb && defaultAppStoreHref) fb.setAttribute('href', defaultAppStoreHref);
      }
    };
    consentSyncHandlers.push(syncCheckoutMode);

    // Live Dec 28 App Store Connect storefront prices + official Apple iCloud+ monthly tiers.
    var QUIZ_STORES = {
      US: { code: 'USD', enSym: '$', arSym: '$', after: false, annual: 39.99, lifetime: 69.99, ic50: 0.99, ic200: 2.99, ic2tb: 9.99 },
      UK: { code: 'GBP', enSym: '£', arSym: '£', after: false, annual: 29.99, lifetime: 69.99, ic50: 0.99, ic200: 2.99, ic2tb: 8.99 },
      CA: { code: 'CAD', enSym: 'CA$', arSym: 'CA$', after: false, annual: 49.99, lifetime: 99.99, ic50: 1.29, ic200: 3.99, ic2tb: 12.99 },
      AU: { code: 'AUD', enSym: 'A$', arSym: 'A$', after: false, annual: 59.99, lifetime: 109.99, ic50: 1.49, ic200: 4.49, ic2tb: 14.99 },
      NZ: { code: 'NZD', enSym: 'NZ$', arSym: 'NZ$', after: false, annual: 64.99, lifetime: 119.99, ic50: 1.69, ic200: 4.99, ic2tb: 16.99 },
      AE: { code: 'AED', enSym: 'AED ', arSym: ' د.إ', after: false, arAfter: true, annual: 129.99, lifetime: 249.99, ic50: 3.99, ic200: 11.99, ic2tb: 39.99 },
      QA: { code: 'QAR', enSym: 'QAR ', arSym: ' ر.ق', after: false, arAfter: true, annual: 129.99, lifetime: 249.99, ic50: 3.69, ic200: 10.99, ic2tb: 36.99 },
      KW: { code: 'USD', enSym: '$', arSym: '$', after: false, annual: 34.99, lifetime: 69.99, ic50: 0.99, ic200: 2.99, ic2tb: 9.99 },
      SA: { code: 'SAR', enSym: 'SAR ', arSym: ' ر.س', after: false, arAfter: true, annual: 99.99, lifetime: 149.99, ic50: 3.99, ic200: 12.99, ic2tb: 44.99 }
    };
    var CA_TZ = {
      'America/Toronto':1,'America/Vancouver':1,'America/Edmonton':1,'America/Winnipeg':1,
      'America/Halifax':1,'America/St_Johns':1,'America/Regina':1,'America/Montreal':1,
      'America/Moncton':1,'America/Whitehorse':1,'America/Yellowknife':1,'America/Iqaluit':1,
      'America/Dawson':1,'America/Thunder_Bay':1,'America/Glace_Bay':1,'America/Goose_Bay':1,
      'America/Cambridge_Bay':1,'America/Swift_Current':1,'America/Rankin_Inlet':1,
      'America/Inuvik':1,'America/Creston':1,'America/Dawson_Creek':1,'America/Fort_Nelson':1,
      'America/Blanc-Sablon':1,'America/Atikokan':1,'America/Rainy_River':1,'America/Resolute':1
    };
    var UK_TZ = {
      'Europe/London':1,'Europe/Belfast':1,'Europe/Jersey':1,'Europe/Guernsey':1,'Europe/Isle_of_Man':1
    };
    var detectQuizStore = function () {
      if (webModeQ) return 'US';
      try {
        var tz = (Intl && Intl.DateTimeFormat) ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '';
        if (tz === 'Asia/Dubai') return 'AE';
        if (tz === 'Asia/Qatar') return 'QA';
        if (tz === 'Asia/Kuwait') return 'KW';
        if (tz === 'Asia/Riyadh') return 'SA';
        if (tz.indexOf('Australia/') === 0) return 'AU';
        if (CA_TZ[tz] || tz.indexOf('Canada/') === 0) return 'CA';
        if (tz === 'Pacific/Auckland' || tz === 'Pacific/Chatham') return 'NZ';
        if (UK_TZ[tz]) return 'UK';
      } catch (_) {}
      return isArQ ? 'AE' : 'US';
    };
    var activeStore = detectQuizStore();
    var fmtQuizMoney = function (n, cfg) {
      var num = Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (isArQ && cfg.arAfter) return num + cfg.arSym;
      if (isArQ) return '\u2066' + cfg.arSym + num + '\u2069';
      return cfg.enSym + num;
    };
    var LRI_ICLOUD = '\u2066iCloud+\u2069';
    var LRI_CS = '\u2066CleanSight\u2069';
    var quizCurrSelect = document.getElementById('quizCurrencySelect');
    var syncCurrencyPills = function () {
      if (quizCurrSelect && quizCurrSelect.value !== activeStore) {
        quizCurrSelect.value = activeStore;
      }
      quizApp.querySelectorAll('.quiz-curr-pill').forEach(function (p) {
        var isCur = p.getAttribute('data-store') === activeStore;
        p.classList.toggle('is-active', isCur);
        p.setAttribute('aria-pressed', isCur ? 'true' : 'false');
      });
    };

    var showStep = function (stepKey) {
      currentStep = String(stepKey);
      qSteps.forEach(function (el) {
        el.hidden = el.getAttribute('data-step') !== currentStep;
      });
      if (qBar) {
        qBar.style.width = currentStep === '3' ? '100%' : (currentStep === 'calc' ? '85%' : (currentStep === '2' ? '66%' : '50%'));
      }
      if (qLabel) {
        if (currentStep === '3') qLabel.textContent = isArQ ? 'خطتك المخصّصة' : 'Your Custom Plan';
        else if (currentStep === 'calc') qLabel.textContent = isArQ ? 'جاري الحساب...' : 'Calculating...';
        else qLabel.textContent = isArQ ? ('الخطوة ' + currentStep + ' من 2') : ('Step ' + currentStep + ' of 2');
      }
    };

    var renderVerdict = function (emitComplete) {
      var cfg = QUIZ_STORES[webModeQ ? 'US' : activeStore] || QUIZ_STORES.US;
      var perPhone = cfg.annual / 72;
      var perPhoneText = fmtQuizMoney(perPhone, cfg) + (isArQ ? '/شهر' : '/mo');
      var annualText = fmtQuizMoney(cfg.annual, cfg);
      var lifetimeText = fmtQuizMoney(cfg.lifetime, cfg);
      var ic50Text = fmtQuizMoney(cfg.ic50, cfg);
      var ic200Text = fmtQuizMoney(cfg.ic200, cfg);
      var cloud200Five = cfg.ic200 * 60;
      var cloud2tbFive = cfg.ic2tb * 60;
      var save200 = cloud200Five - cfg.lifetime;
      var save2tb = cloud2tbFive - cfg.lifetime;

      var titleEl = document.getElementById('quizVerdictTitle');
      var proofEl = document.getElementById('quizProofPill');
      var gbEl = document.getElementById('quizGbVal');
      var saveLabelEl = document.getElementById('quizSaveLabel');
      var saveEl = document.getElementById('quizSaveVal');
      var perLabelEl = document.getElementById('quizPerPhoneLabel');
      var perEl = document.getElementById('quizPerPhoneVal');
      var cloudLabelEl = document.getElementById('quizCloudLabel');
      var cloudValEl = document.getElementById('quizCloudVal');
      var cloudBarEl = document.getElementById('quizCloudBar');
      var cleanLabelEl = document.getElementById('quizCleanLabel');
      var cleanValEl = document.getElementById('quizCleanVal');
      var cleanBarEl = document.getElementById('quizCleanBar');
      var listEl = document.getElementById('quizChecklist');
      var fineEl = document.getElementById('quizFinePrint');

      if (proofEl && webModeQ) {
        proofEl.textContent = isArQ ? 'يعمل 100% محليًا · وضع الطيران · تفعيل فوري بالبريد' : '100% Offline · Airplane Mode · Instant Email Activation';
      }

      var gbText;
      if (qAnswers.size === 'small') {
        gbText = isArQ ? '10 – 25 جيجا' : '10 – 25 GB';
        var rangeMo = ic50Text + '–' + ic200Text + (isArQ ? '/شهر' : '/mo');
        if (titleEl) {
          titleEl.textContent = isArQ
            ? ('استعد ' + gbText + ' وتفادَ ترقية ' + LRI_ICLOUD + ' (' + rangeMo + ')')
            : ('Reclaim ' + gbText + ' & skip ' + rangeMo + ' iCloud+ upgrades');
        }
        if (cloudLabelEl) cloudLabelEl.textContent = isArQ ? ('ترقية ' + LRI_ICLOUD + ' الشهرية') : 'iCloud+ 50–200 GB';
        if (cloudValEl) cloudValEl.textContent = rangeMo;
        if (cloudBarEl) cloudBarEl.style.width = '100%';
        if (webModeQ) {
          if (cleanLabelEl) cleanLabelEl.textContent = isArQ ? (LRI_CS + ' عرض الويب') : 'CleanSight Web Pass';
          if (cleanValEl) cleanValEl.textContent = isArQ ? '\u2066$2.99\u2069 / 7 أيام' : '$2.99 / 7d';
          if (cleanBarEl) cleanBarEl.style.width = '42%';
        } else {
          if (cleanLabelEl) cleanLabelEl.textContent = isArQ ? (LRI_CS + ' السنوي (6 أجهزة)') : 'CleanSight Annual (6 phones)';
          if (cleanValEl) cleanValEl.textContent = perPhoneText;
          if (cleanBarEl) cleanBarEl.style.width = Math.max(16, Math.min(82, Math.round((perPhone / cfg.ic200) * 100))) + '%';
        }
        if (saveLabelEl) saveLabelEl.textContent = isArQ ? 'الترقية التي تتفاداها' : 'Upgrade avoided';
        if (saveEl) saveEl.textContent = rangeMo;
      } else if (qAnswers.size === 'large') {
        gbText = isArQ ? '25 – 50+ جيجا' : '25 – 50+ GB';
        var save2tbText = fmtQuizMoney(save2tb, cfg);
        if (titleEl) {
          titleEl.textContent = isArQ
            ? ('استعد ' + gbText + ' ووفّر ' + save2tbText + ' مقارنة بـ 5 سنوات ' + LRI_ICLOUD)
            : ('Reclaim ' + gbText + ' & save ' + save2tbText + ' vs. 5 years of iCloud+');
        }
        if (cloudLabelEl) cloudLabelEl.textContent = isArQ ? (LRI_ICLOUD + ' 2 تيرا (5 سنوات)') : 'iCloud+ 2 TB (5 yrs)';
        if (cloudValEl) cloudValEl.textContent = fmtQuizMoney(cloud2tbFive, cfg);
        if (cloudBarEl) cloudBarEl.style.width = '100%';
        if (cleanLabelEl) cleanLabelEl.textContent = isArQ ? (LRI_CS + ' مدى الحياة') : 'CleanSight Lifetime';
        if (cleanValEl) cleanValEl.textContent = lifetimeText;
        if (cleanBarEl) cleanBarEl.style.width = Math.max(12, Math.round((cfg.lifetime / cloud2tbFive) * 100)) + '%';
        if (saveLabelEl) saveLabelEl.textContent = isArQ ? 'توفير 5 سنوات' : '5-year savings';
        if (saveEl) saveEl.textContent = save2tbText;
      } else {
        gbText = isArQ ? '15 – 30 جيجا' : '15 – 30 GB';
        var save200Text = fmtQuizMoney(save200, cfg);
        if (titleEl) {
          titleEl.textContent = isArQ
            ? ('استعد ' + gbText + ' ووفّر ' + save200Text + ' مقارنة بـ 5 سنوات ' + LRI_ICLOUD)
            : ('Reclaim ' + gbText + ' & save ' + save200Text + ' vs. 5 years of iCloud+');
        }
        if (cloudLabelEl) cloudLabelEl.textContent = isArQ ? (LRI_ICLOUD + ' 200 جيجا (5 سنوات)') : 'iCloud+ 200 GB (5 yrs)';
        if (cloudValEl) cloudValEl.textContent = fmtQuizMoney(cloud200Five, cfg);
        if (cloudBarEl) cloudBarEl.style.width = '100%';
        if (cleanLabelEl) cleanLabelEl.textContent = isArQ ? (LRI_CS + ' مدى الحياة') : 'CleanSight Lifetime';
        if (cleanValEl) cleanValEl.textContent = lifetimeText;
        if (cleanBarEl) cleanBarEl.style.width = Math.max(14, Math.round((cfg.lifetime / cloud200Five) * 100)) + '%';
        if (saveLabelEl) saveLabelEl.textContent = isArQ ? 'توفير 5 سنوات' : '5-year savings';
        if (saveEl) saveEl.textContent = save200Text;
      }

      if (gbEl) gbEl.textContent = gbText;
      if (webModeQ) {
        if (perLabelEl) perLabelEl.textContent = isArQ ? 'عرض الويب (USD)' : 'Web Pass (USD)';
        if (perEl) perEl.textContent = isArQ ? '\u2066$2.99\u2069 / 7 أيام' : '$2.99 / 7d';
      } else {
        if (perLabelEl) perLabelEl.textContent = isArQ ? 'السنوي · 6 أجهزة' : 'Annual · 6 iPhones';
        if (perEl) perEl.textContent = perPhoneText;
      }
      if (listEl) {
        var bullets;
        if (webModeQ) {
          bullets = isArQ
            ? [
                qAnswers.pain === 'security'
                  ? 'فلتر رسائل الاحتيال دون إنترنت + حاجب إعلانات Safari + خزنة Face ID للبطاقات والهويات.'
                  : 'تنظيف المكررة والضبابية وضغط فيديوهات 4K محليًا على جهازك دون رفع أي صورة.',
                WEB_TERMS_TEXT_Q + '.'
              ]
            : [
                qAnswers.pain === 'security'
                  ? 'Offline SMS Scam Filter + 5,000+ rule Safari Blocker + zero-iCloud Face ID Vault.'
                  : 'Clean duplicates, blurry shots & shrink 4K videos on-device with zero cloud uploads.',
                'USD web pass for 1 iPhone with instant email activation link — cancel anytime.'
              ];
        } else {
          bullets = isArQ
            ? [
                qAnswers.pain === 'security'
                  ? 'فلتر رسائل الاحتيال دون إنترنت + حاجب إعلانات Safari + خزنة Face ID للبطاقات والهويات.'
                  : 'تنظيف المكررة والضبابية وضغط فيديوهات 4K محليًا على جهازك دون رفع أي صورة.',
                'خطة واحدة تغطي حتى 6 أجهزة عائلية (' + annualText + '/سنة = ' + perPhoneText + ' لكل جهاز) أو ' + lifetimeText + ' مدى الحياة.'
              ]
            : [
                qAnswers.pain === 'security'
                  ? 'Offline SMS Scam Filter + 5,000+ rule Safari Blocker + zero-iCloud Face ID Vault.'
                  : 'Clean duplicates, blurry shots & shrink 4K videos on-device with zero cloud uploads.',
                'One plan covers 6 family iPhones (' + annualText + '/yr = ' + perPhoneText + ' per phone) or ' + lifetimeText + ' Lifetime once.'
              ];
        }
        listEl.innerHTML = bullets.map(function (b) { return '<li>' + b + '</li>'; }).join('');
      }
      if (fineEl) {
        if (webModeQ) {
          fineEl.textContent = isArQ
            ? 'دفع الويب يحصّل \u2066$2.99\u2069 لمدة 7 أيام ثم \u2066$29.99\u2069/سنة بالدولار (آيفون واحد، رابط تفعيل فوري عبر البريد، إلغاء بأي وقت). صورك لا تغادر جهازك.'
            : 'Web checkout bills $2.99 for a 7-day pass, then $29.99/yr in USD (1 iPhone, instant email activation link, cancel anytime). Photos never leave your iPhone.';
        } else if (activeStore === 'SA') {
          fineEl.textContent = isArQ
            ? ('الفحص مجاني (مع أول تنظيف حتى 5 عناصر مؤهلة مجانًا). مدى الحياة ' + lifetimeText + ' مرة واحدة أو السنوي ' + annualText + '/سنة (' + perPhoneText + ' لكل جهاز لـ 6 أجهزة، دفعة واحدة شفافة حسب متجر App Store). صورك لا تغادر جهازك.')
            : ('Scanning is free (first clean-up up to 5 eligible items free). Lifetime Pro is ' + lifetimeText + ' once or Annual ' + annualText + '/yr (' + perPhoneText + ' per phone for 6 iPhones; exact store pricing shown in App Store). Photos never leave your iPhone.');
        } else {
          fineEl.textContent = isArQ
            ? ('الفحص مجاني (مع أول تنظيف حتى 5 عناصر مؤهلة مجانًا). السنوي ' + annualText + '/سنة (' + perPhoneText + ' لكل جهاز لـ 6 أجهزة، مع تجربة مجانية أو عرض السنة الأولى للمؤهلين) أو مدى الحياة ' + lifetimeText + ' مرة واحدة. صورك لا تغادر جهازك.')
            : ('Scanning is free (first clean-up up to 5 eligible items free). Annual Pro is ' + annualText + '/yr (' + perPhoneText + ' per phone for 6 iPhones, with 7-day trial or Year-1 intro offer where eligible) or Lifetime ' + lifetimeText + ' once. Photos never leave your iPhone.');
        }
      }
      syncCurrencyPills();
      syncCheckoutMode();
      if (emitComplete) {
        trackEvent('web_tool_used', {
          tool_name: 'web2app_quiz',
          action: 'complete',
          result_class: qAnswers.pain + '_' + qAnswers.size
        });
      }
    };

    var runCalcTransition = function () {
      if (calcTimer) window.clearTimeout(calcTimer);
      showStep('calc');
      var fill = document.getElementById('quizCalcFill');
      if (fill) {
        fill.style.transition = 'none';
        fill.style.width = '0%';
        void fill.offsetWidth;
        fill.style.transition = reduce ? 'none' : 'width .42s ease-out';
        fill.style.width = '100%';
      }
      calcTimer = window.setTimeout(function () {
        calcTimer = null;
        renderVerdict(true);
        showStep('3');
      }, 450);
    };

    quizApp.querySelectorAll('.quiz-opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var q = btn.getAttribute('data-q');
        var v = btn.getAttribute('data-val');
        if (q && v) qAnswers[q] = v;
        if (currentStep === '1') {
          trackEvent('web_tool_used', { tool_name: 'web2app_quiz', action: 'step1_' + v });
          showStep('2');
        } else if (currentStep === '2') {
          runCalcTransition();
        }
      });
    });
    quizApp.querySelectorAll('.quiz-back').forEach(function (b) {
      b.addEventListener('click', function () {
        if (calcTimer) { window.clearTimeout(calcTimer); calcTimer = null; }
        showStep('1');
      });
    });
    if (quizCurrSelect) {
      quizCurrSelect.addEventListener('change', function () {
        var nextStore = quizCurrSelect.value;
        if (!nextStore || !QUIZ_STORES[nextStore] || nextStore === activeStore) return;
        activeStore = nextStore;
        renderVerdict(false);
        trackEvent('web_tool_used', { tool_name: 'web2app_quiz', action: 'currency_' + nextStore.toLowerCase() });
      });
    }
    quizApp.querySelectorAll('.quiz-curr-pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        var nextStore = pill.getAttribute('data-store');
        if (!nextStore || !QUIZ_STORES[nextStore] || nextStore === activeStore) return;
        activeStore = nextStore;
        renderVerdict(false);
        trackEvent('web_tool_used', { tool_name: 'web2app_quiz', action: 'currency_' + nextStore.toLowerCase() });
      });
    });
    var copyBtn = document.getElementById('quizCopyCodeBtn');
    if (copyBtn) {
      var copyResetTimer = null;
      var quizCodeEl = document.getElementById('quizPromoCode');
      copyBtn.addEventListener('click', function () {
        copyTextWithFallback('DEALS2027', quizCodeEl, function (ok) {
          if (ok) {
            copyBtn.textContent = isArQ ? 'تم النسخ' : 'Copied';
            copyBtn.classList.add('is-copied');
            if (copyResetTimer) window.clearTimeout(copyResetTimer);
            copyResetTimer = window.setTimeout(function () {
              copyBtn.textContent = isArQ ? 'نسخ' : 'Copy';
              copyBtn.classList.remove('is-copied');
            }, 2000);
          }
        });
        trackEvent('web_tool_used', { tool_name: 'web2app_quiz', action: 'copy_deals2027' });
      });
    }
    var restartBtn = document.getElementById('quizRestartBtn');
    if (restartBtn) {
      restartBtn.addEventListener('click', function () {
        if (calcTimer) { window.clearTimeout(calcTimer); calcTimer = null; }
        showStep('1');
      });
    }
    syncCurrencyPills();
  }

  // Interactive 1-Screen Storage Rescue Funnel (/rescue/ & /ar/rescue/, zero PII, Gulf-first + Tier-1).
  var rescueApp = document.getElementById('rescueApp');
  if (rescueApp) {
    var isArR = rescueApp.getAttribute('data-lang') === 'ar' || document.documentElement.lang === 'ar';
    var R_STORES = {
      AE: { enSym: 'AED ', arSym: ' د.إ', arAfter: true, annual: 129.99, lifetime: 249.99, deal: 69.99 },
      QA: { enSym: 'QAR ', arSym: ' ر.ق', arAfter: true, annual: 129.99, lifetime: 249.99, deal: 69.99 },
      KW: { enSym: '$', arSym: '$', arAfter: false, annual: 34.99, lifetime: 69.99, deal: 24.99 },
      US: { enSym: '$', arSym: '$', arAfter: false, annual: 39.99, lifetime: 69.99, deal: 24.99 },
      UK: { enSym: '£', arSym: '£', arAfter: false, annual: 29.99, lifetime: 69.99 },
      CA: { enSym: 'CA$', arSym: 'CA$', arAfter: false, annual: 49.99, lifetime: 99.99 },
      AU: { enSym: 'A$', arSym: 'A$', arAfter: false, annual: 59.99, lifetime: 109.99 },
      NZ: { enSym: 'NZ$', arSym: 'NZ$', arAfter: false, annual: 64.99, lifetime: 119.99 },
      SA: { enSym: 'SAR ', arSym: ' ر.س', arAfter: true, annual: 99.99, lifetime: 149.99, deal: 69.99 }
    };
    var R_HOGS = isArR ? {
      dupes: { keepT: 'اللقطة الأوضح تلقائيًا', keepS: 'تحليل 100% على جهازك', remT: 'النسخ الإضافية', remS: 'تبقى 30 يومًا بالمحذوفة مؤخرًا', tag: 'فحص 30 ث', pct: 74, keepImg: '/assets/media/v11-rescue-keep-dupes-ar.webp', remImg: '/assets/media/v11-rescue-rem-dupes-ar.webp' },
      videos: { keepT: 'نفس الذكريات بجودة HEVC', keepS: 'معاينة قبل وبعد الضغط', remT: 'فيديوهات 4K الضخمة', remS: 'ضغط محلي بالكامل على الآيفون', tag: 'ضغط محلي', pct: 88, keepImg: '/assets/media/v11-rescue-keep-videos.webp', remImg: '/assets/media/v11-rescue-rem-videos.webp' },
      whatsapp: { keepT: 'المحادثات والإيصالات المهمة', keepS: 'حفظ الإيصالات في ألبوم خاص', remT: 'لقطات مكررة ووسائط قديمة', remS: 'مع فحص البطاقات والهويات محليًا', tag: 'فحص محلي', pct: 64, keepImg: '/assets/media/v11-rescue-keep-whatsapp.webp', remImg: '/assets/media/v11-rescue-rem-whatsapp.webp' }
    } : {
      dupes: { keepT: 'Sharpest Original', keepS: 'Auto-picked on-device', remT: 'Extra Copies', remS: '30-day Recently Deleted', tag: '30s Scan', pct: 74, keepImg: '/assets/media/v11-rescue-keep-dupes-en.webp', remImg: '/assets/media/v11-rescue-rem-dupes-en.webp' },
      videos: { keepT: 'Crisp HEVC Video', keepS: 'Original vs. Compressed preview', remT: 'Oversized 4K Originals', remS: 'Re-encoded locally on iPhone', tag: 'HEVC Local', pct: 88, keepImg: '/assets/media/v11-rescue-keep-videos.webp', remImg: '/assets/media/v11-rescue-rem-videos.webp' },
      whatsapp: { keepT: 'Saved Chats & Receipts', keepS: 'Auto-files receipts & tickets', remT: 'Old Memes & OTP Captures', remS: 'Plus local ID/card Privacy Scan', tag: 'Local OCR', pct: 64, keepImg: '/assets/media/v11-rescue-keep-whatsapp.webp', remImg: '/assets/media/v11-rescue-rem-whatsapp.webp' }
    };
    var R_WEB_CHECKOUT_DEFAULT = false;
    var isRWebCheckout = function () {
      try {
        var sp = new URLSearchParams(window.location.search || '');
        if (sp.get('checkout') === 'web') return true;
        if (sp.get('checkout') === 'app') return false;
      } catch (_) {}
      return R_WEB_CHECKOUT_DEFAULT;
    };
    var rWebMode = isRWebCheckout();
    var detectRescueStore = function () {
      if (rWebMode) return 'US';
      try {
        var tz = (Intl && Intl.DateTimeFormat) ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '';
        if (tz === 'Asia/Dubai') return 'AE';
        if (tz === 'Asia/Qatar') return 'QA';
        if (tz === 'Asia/Kuwait') return 'KW';
        if (tz === 'Asia/Riyadh') return 'SA';
        if (tz.indexOf('Australia/') === 0) return 'AU';
        if (tz.indexOf('Canada/') === 0 || /Toronto|Vancouver|Edmonton|Montreal|Winnipeg|Halifax/.test(tz)) return 'CA';
        if (tz === 'Pacific/Auckland') return 'NZ';
        if (tz === 'Europe/London') return 'UK';
      } catch (_) {}
      return isArR ? 'AE' : 'US';
    };
    var rStore = detectRescueStore();
    var rHog = 'dupes';
    var fmtRMoney = function (n, cfg) {
      var num = Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (isArR && cfg.arAfter) return num + cfg.arSym;
      if (isArR) return '\u2066' + cfg.arSym + num + '\u2069';
      return cfg.enSym + num;
    };
    var rCta = document.getElementById('rescueStoreCta');
    var isPrivacyAngle = (function () {
      try {
        var sp = new URLSearchParams(window.location.search || '');
        if (sp.get('angle') === 'privacy') return true;
      } catch (_) {}
      var cont = String(pageAttr.utm_content || '');
      return /ondev|priv|airplane/i.test(cont);
    })();
    if (isPrivacyAngle) {
      rescueApp.setAttribute('data-angle', 'privacy');
      var alertTitle = document.getElementById('rescueAlertTitle') || rescueApp.querySelector('.rescue-alert-copy h1, .rescue-alert-copy strong');
      var alertSub = rescueApp.querySelector('.rescue-alert-copy span');
      if (alertTitle) {
        alertTitle.textContent = isArR
          ? 'نظّف آيفونك بخصوصية على جهازك'
          : 'Clean Your iPhone Privately On-Device';
      }
      if (alertSub) {
        alertSub.textContent = isArR
          ? 'صورك لا تغادر آيفونك أبدًا — بدون رفع للسحابة وبدون حساب.'
          : 'Photos never leave your iPhone — zero cloud uploads, zero accounts.';
      }
      if (rCta) {
        try {
          var pu = new URL(rCta.getAttribute('href') || '');
          if (pu.hostname.indexOf('apps.apple.com') !== -1) {
            pu.searchParams.set('ppid', isArR ? '05637560-c75e-43e3-8aec-3e1e2a436ad9' : 'b27506ad-ff91-4871-90e8-16bb42a2c604');
            rCta.setAttribute('href', pu.toString());
          }
        } catch (_) {}
      }
    }
    var rDefaultHref = rCta ? (rCta.getAttribute('href') || 'https://apps.apple.com/app/id6814124358') : 'https://apps.apple.com/app/id6814124358';
    var R_WEB_TERMS_TEXT = isArR
      ? 'عرض 7 أيام بـ \u2066$2.99\u2069 ثم \u2066$29.99\u2069/سنة (دولار USD · آيفون واحد · رابط تفعيل فوري عبر البريد)'
      : '$2.99 7-day pass → $29.99/yr (USD · 1 iPhone · instant email activation link)';

    var syncRescueCheckout = function () {
      if (!rWebMode || !rCta) return;
      var cur = rCta.getAttribute('href') || rDefaultHref;
      if (cur.indexOf('apps.apple.com') !== -1) rDefaultHref = cur;
      var rMinBadge = document.querySelector('.min-badge');
      if (rMinBadge) rMinBadge.textContent = isArR ? 'يعمل دون إنترنت · Apple Pay' : 'Works Offline · Apple Pay';
      var rCurrBar = document.getElementById('rescueCurrencyBar');
      if (rCurrBar) {
        rCurrBar.hidden = true;
        rCurrBar.style.display = 'none';
      }
      var rWebTerms = document.getElementById('rescueWebTerms');
      if (rWebTerms) {
        rWebTerms.textContent = R_WEB_TERMS_TEXT;
        rWebTerms.hidden = false;
      }
      rCta.setAttribute('href', buildRcWebCheckoutUrl({
        defaultPath: isArR ? '/ar/rescue/' : '/rescue/',
        lang: isArR ? 'ar' : 'en',
        funnel: 'rescue_' + rHog
      }));
      rCta.setAttribute('data-track', 'rescue_web_checkout');
      rCta.textContent = isArR ? 'تفعيل Pro عبر Apple Pay' : 'Unlock Pro with Apple Pay';
      var chip = document.getElementById('rescueCodeChip');
      if (chip && !chip.getAttribute('data-web-swapped')) {
        chip.setAttribute('data-web-swapped', '1');
        var lbl = isArR ? 'أو افحص مجانًا (6 أجهزة):' : 'Or scan free (6 family iPhones):';
        var lnk = isArR ? 'تحميل مجاني من App Store' : 'Download Free on App Store';
        chip.innerHTML = '<span class="quiz-code-text">' + lbl + '</span><a class="quiz-copy-btn" id="rescueAppStoreFallback" data-track="rescue_appstore_fallback" href="' + rDefaultHref + '">' + lnk + '</a>';
      }
    };
    consentSyncHandlers.push(syncRescueCheckout);
    var rCurrSelect = document.getElementById('rescueCurrencySelect');
    var renderRescue = function () {
      var h = R_HOGS[rHog] || R_HOGS.dupes;
      var cfg = R_STORES[rWebMode ? 'US' : rStore] || R_STORES.US;
      var annualText = fmtRMoney(cfg.annual, cfg);
      var lifetimeText = fmtRMoney(cfg.lifetime, cfg);
      var perPhone = fmtRMoney(cfg.annual / 72, cfg) + (isArR ? '/شهر' : '/mo');
      var kt = document.getElementById('rescueKeepTitle');
      var ks = document.getElementById('rescueKeepSub');
      var rt = document.getElementById('rescueRemTitle');
      var rs = document.getElementById('rescueRemSub');
      var ki = document.getElementById('rescueKeepImg');
      var ri = document.getElementById('rescueRemImg');
      var gb = document.getElementById('rescueGbOut');
      var bar = document.getElementById('rescueBarFill');
      var pl = document.getElementById('rescuePlanLabel');
      var pp = document.getElementById('rescuePerPhone');
      var pps = document.getElementById('rescuePerPhoneSub');
      var dm = document.getElementById('rescueDealMath');
      var fp = document.getElementById('rescueFinePrint');
      if (kt) kt.textContent = h.keepT;
      if (ks) ks.textContent = h.keepS;
      if (rt) rt.textContent = h.remT;
      if (rs) rs.textContent = h.remS;
      if (ki && h.keepImg) ki.setAttribute('src', h.keepImg);
      if (ri && h.remImg) ri.setAttribute('src', h.remImg);
      if (gb) gb.textContent = h.tag;
      if (bar) bar.style.width = h.pct + '%';
      if (rWebMode) {
        if (pl) pl.textContent = isArR ? 'عرض الويب (USD)' : 'Web Pass (USD)';
        if (pp) pp.textContent = isArR ? '\u2066$2.99\u2069 / 7 أيام' : '$2.99 / 7d';
        if (pps) pps.textContent = isArR ? 'ثم \u2066$29.99\u2069/سنة · جهاز واحد' : 'then $29.99/yr · 1 iPhone';
        if (fp) {
          fp.textContent = isArR
            ? 'دفع الويب يحصّل \u2066$2.99\u2069 لمدة 7 أيام ثم \u2066$29.99\u2069/سنة بالدولار (آيفون واحد، رابط تفعيل فوري عبر البريد، إلغاء بأي وقت). صورك لا تغادر جهازك وتبقى 30 يومًا في «المحذوفة مؤخرًا».'
            : 'Web checkout bills $2.99 for a 7-day pass, then $29.99/yr in USD (1 iPhone, instant email activation link, cancel anytime). Photos never leave your iPhone and stay in Recently Deleted for 30 days.';
        }
      } else {
        if (pl) pl.textContent = isArR ? 'السنوي · 6 أجهزة' : 'Annual · 6 iPhones';
        if (pp) pp.textContent = annualText + (isArR ? '/سنة' : '/yr');
        if (pps) pps.textContent = isArR ? (perPhone + ' لكل جهاز') : (perPhone + ' per phone');
        if (dm) {
          if (cfg.deal) {
            var dealText = fmtRMoney(cfg.deal, cfg);
            var dealPerPhone = fmtRMoney(cfg.deal / 72, cfg) + (isArR ? '/شهر' : '/mo');
            dm.textContent = isArR
              ? (dealText + ' · ' + dealPerPhone + ' × 6 أجهزة')
              : (dealText + ' · ' + dealPerPhone + ' × 6 iPhones');
          } else {
            dm.textContent = isArR ? 'عرض السنة الأولى · 6 أجهزة' : 'Year-1 offer · 6 family iPhones';
          }
        }
        if (fp) {
          if (rStore === 'SA') {
            fp.textContent = isArR
              ? ('فحص مجاني (أول تنظيف حتى 5 عناصر مؤهلة مجانًا). مدى الحياة ' + lifetimeText + ' مرة واحدة أو السنوي ' + annualText + '/سنة (' + perPhone + ' لكل جهاز لـ 6 أجهزة، بأسعار App Store الشفافة). المساحة تقديرية؛ بدون حساب وصورك لا تغادر جهازك.')
              : ('Free scan (first clean-up up to 5 eligible items free). Lifetime Pro ' + lifetimeText + ' once or Annual ' + annualText + '/yr (' + perPhone + ' per phone · 6 iPhones; exact store pricing in App Store). Estimated storage; zero account; photos never leave your iPhone.');
          } else {
            var yr1Note = cfg.deal ? (fmtRMoney(cfg.deal, cfg) + ' Yr 1 with DEALS2027') : 'Yr-1 offer';
            fp.textContent = isArR
              ? ('فحص مجاني (أول تنظيف حتى 5 عناصر مؤهلة مجانًا). السنوي ' + annualText + '/سنة (' + perPhone + ' لكل جهاز لـ 6 أجهزة، مع تجربة مجانية أو عرض السنة الأولى للمؤهلين) أو مدى الحياة ' + lifetimeText + '. المساحة تقديرية؛ بدون حساب وصورك لا تغادر جهازك.')
              : ('Free scan (first clean-up up to 5 eligible items free). Annual Pro ' + annualText + '/yr (' + perPhone + ' per phone · 6 iPhones; 7-day trial or ' + yr1Note + ' where eligible) or Lifetime ' + lifetimeText + '. Estimated storage; zero account; photos never leave your iPhone.');
          }
        }
      }
      rescueApp.querySelectorAll('.rescue-tab').forEach(function (b) {
        var on = b.getAttribute('data-hog') === rHog;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (rCurrSelect && rCurrSelect.value !== rStore) {
        rCurrSelect.value = rStore;
      }
      rescueApp.querySelectorAll('.quiz-curr-pill').forEach(function (p) {
        var on = p.getAttribute('data-store') === rStore;
        p.classList.toggle('is-active', on);
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      syncRescueCheckout();
    };
    rescueApp.querySelectorAll('.rescue-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        rHog = b.getAttribute('data-hog') || 'dupes';
        renderRescue();
        trackEvent('web_tool_used', { tool_name: 'web2app_rescue', action: 'hog_' + rHog });
      });
    });
    if (rCurrSelect) {
      rCurrSelect.addEventListener('change', function () {
        var s = rCurrSelect.value;
        if (!s || !R_STORES[s] || s === rStore) return;
        rStore = s;
        renderRescue();
        trackEvent('web_tool_used', { tool_name: 'web2app_rescue', action: 'currency_' + s.toLowerCase() });
      });
    }
    rescueApp.querySelectorAll('.quiz-curr-pill').forEach(function (p) {
      p.addEventListener('click', function () {
        var s = p.getAttribute('data-store');
        if (!s || !R_STORES[s]) return;
        rStore = s;
        renderRescue();
        trackEvent('web_tool_used', { tool_name: 'web2app_rescue', action: 'currency_' + s.toLowerCase() });
      });
    });
    var rCopy = document.getElementById('rescueCopyBtn');
    if (rCopy) {
      var rCopyResetTimer = null;
      var rescueCodeEl = document.getElementById('rescuePromoCode');
      rCopy.addEventListener('click', function () {
        copyTextWithFallback('DEALS2027', rescueCodeEl, function (ok) {
          if (ok) {
            rCopy.textContent = isArR ? 'تم النسخ' : 'Copied';
            rCopy.classList.add('is-copied');
            if (rCopyResetTimer) window.clearTimeout(rCopyResetTimer);
            rCopyResetTimer = window.setTimeout(function () {
              rCopy.textContent = isArR ? 'نسخ' : 'Copy';
              rCopy.classList.remove('is-copied');
            }, 2000);
          }
        });
        trackEvent('web_tool_used', { tool_name: 'web2app_rescue', action: 'copy_deals2027' });
      });
    }
    renderRescue();
  }

  // GCC-aware localized pricing switcher on Arabic home page (/ar/, AE/QA/KW/SA).
  var arHomeCurrBar = document.getElementById('arHomeCurrencyBar');
  if (arHomeCurrBar) {
    var AR_HOME_STORES = {
      AE: { name: 'متجر الإمارات', mo: '14.99 د.إ', yr: '129.99 د.إ', per: '1.81 د.إ/شهر لكل آيفون (6 أجهزة)', lt: '249.99 د.إ', deal: '69.99 د.إ' },
      QA: { name: 'متجر قطر', mo: '14.99 ر.ق', yr: '129.99 ر.ق', per: '1.81 ر.ق/شهر لكل آيفون (6 أجهزة)', lt: '249.99 ر.ق', deal: '69.99 ر.ق' },
      KW: { name: 'متجر الكويت', mo: '\u2066$3.99\u2069', yr: '\u2066$34.99\u2069', per: '\u2066$0.49\u2069/شهر لكل آيفون (6 أجهزة)', lt: '\u2066$69.99\u2069', deal: '\u2066$24.99\u2069' },
      SA: { name: 'المتجر السعودي', mo: '14.99 ر.س', yr: '99.99 ر.س', per: '1.39 ر.س/شهر لكل آيفون (6 أجهزة)', lt: '149.99 ر.س', deal: '69.99 ر.س' }
    };
    var detectArHomeStore = function () {
      try {
        var tz = (Intl && Intl.DateTimeFormat) ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '';
        if (tz === 'Asia/Qatar') return 'QA';
        if (tz === 'Asia/Kuwait') return 'KW';
        if (tz === 'Asia/Riyadh') return 'SA';
      } catch (_) {}
      return 'AE';
    };
    var arHomeStore = detectArHomeStore();
    var renderArHomePrices = function () {
      var c = AR_HOME_STORES[arHomeStore] || AR_HOME_STORES.AE;
      var m = document.getElementById('arPriceMonthly');
      var y = document.getElementById('arPriceAnnual');
      var p = document.getElementById('arPriceAnnualPer');
      var l = document.getElementById('arPriceLifetime');
      var n = document.getElementById('arPricingNote');
      var d = document.getElementById('arHomeDealPrice');
      if (m) m.textContent = c.mo;
      if (y) y.textContent = c.yr;
      if (p) p.textContent = c.per;
      if (l) l.textContent = c.lt;
      if (d) d.textContent = c.deal;
      if (n) n.textContent = 'أسعار ' + c.name + ' (وتتوفر أسعار محلية في الإمارات وقطر والكويت والسعودية). يعرض \u2066App Store\u2069 السعر الدقيق بعملتك المحلية قبل الشراء.';
      arHomeCurrBar.querySelectorAll('.quiz-curr-pill').forEach(function (btn) {
        var on = btn.getAttribute('data-store') === arHomeStore;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    arHomeCurrBar.querySelectorAll('.quiz-curr-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = btn.getAttribute('data-store');
        if (!s || !AR_HOME_STORES[s]) return;
        arHomeStore = s;
        renderArHomePrices();
      });
    });
    renderArHomePrices();
  }

  // Interactive 5-Second Storage Waste Calculator inside Panic Storage SEO Guides.
  var panicCalc = document.getElementById('panicCalc');
  if (panicCalc) {
    var isArP = panicCalc.getAttribute('data-lang') === 'ar' || document.documentElement.lang === 'ar';
    var pState = { photos: '12k', vid: 'med' };
    var pPhotoMap = { '5k': [3, 6], '12k': [7, 12], '25k': [14, 26] };
    var pVidMap = { low: [4, 8], med: [11, 20], high: [22, 42] };
    var renderPanic = function () {
      var pr = pPhotoMap[pState.photos] || [7, 12];
      var vr = pVidMap[pState.vid] || [11, 20];
      var unit = isArP ? ' جيجا' : ' GB';
      var tot = document.getElementById('panicTotalGb');
      var pg = document.getElementById('panicPhotoGb');
      var vg = document.getElementById('panicVidGb');
      if (tot) tot.textContent = (pr[0] + vr[0]) + ' – ' + (pr[1] + vr[1]) + unit;
      if (pg) pg.textContent = pr[0] + ' – ' + pr[1] + unit;
      if (vg) vg.textContent = vr[0] + ' – ' + vr[1] + unit;
      panicCalc.querySelectorAll('.panic-pill').forEach(function (b) {
        var k = b.getAttribute('data-p');
        var v = b.getAttribute('data-v');
        b.classList.toggle('is-active', pState[k] === v);
      });
    };
    panicCalc.querySelectorAll('.panic-pill').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-p');
        var v = b.getAttribute('data-v');
        if (k && v) {
          pState[k] = v;
          renderPanic();
          trackEvent('web_tool_used', { tool_name: 'panic_storage_calc', action: k + '_' + v });
        }
      });
    });
    renderPanic();
  }

  // Interactive 1-Screen WhatsApp Phantom Storage & Double-Save Audit (/whatsapp-storage/ & /ar/whatsapp-storage/).
  var waApp = document.getElementById('waCalcApp');
  if (waApp) {
    var isArWa = waApp.getAttribute('data-lang') === 'ar' || document.documentElement.lang === 'ar';
    var waState = { groups: 'med', autosave: 'on', videos: 'med' };
    var waGroupBase = { low: 1.8, med: 4.6, high: 9.2 };
    var waVideoBase = { low: 1.6, med: 5.4, high: 12.5 };
    var renderWaAudit = function () {
      var gBase = waGroupBase[waState.groups] || 4.6;
      var vBase = waVideoBase[waState.videos] || 5.4;
      var saveOn = waState.autosave === 'on';
      var dupGb = saveOn ? ((gBase + vBase) * 0.72) : (gBase * 0.22);
      var vidGb = saveOn ? (vBase * 0.55) : (vBase * 0.48);
      var total = Math.max(0.6, dupGb + vidGb);
      var low = Math.max(0.5, total * 0.75);
      var high = total * 1.25;
      var resultClass = saveOn
        ? ((waState.groups === 'high' || waState.videos === 'high' || total >= 12) ? 'high_double_save' : 'moderate_double_save')
        : 'whatsapp_only';
      var unit = isArWa ? ' جيجا' : ' GB';
      var totEl = document.getElementById('waTotalGb');
      var dupEl = document.getElementById('waDupGb');
      var vidEl = document.getElementById('waVidGb');
      var dupBar = document.getElementById('waDupBar');
      var vidBar = document.getElementById('waVidBar');
      var badgeEl = document.getElementById('waSeverityBadge');
      var step1El = document.getElementById('waFixStep1');
      if (totEl) totEl.textContent = low.toFixed(1) + ' – ' + high.toFixed(1) + unit;
      if (dupEl) dupEl.textContent = dupGb.toFixed(1) + unit;
      if (vidEl) vidEl.textContent = vidGb.toFixed(1) + unit;
      var dupPct = Math.max(6, Math.min(94, Math.round((dupGb / total) * 100)));
      var vidPct = Math.max(6, 100 - dupPct);
      if (dupBar) dupBar.style.width = dupPct + '%';
      if (vidBar) vidBar.style.width = vidPct + '%';
      if (badgeEl) {
        badgeEl.className = 'wa-badge ' + (saveOn ? 'is-warn' : 'is-ok');
        if (resultClass === 'high_double_save') {
          badgeEl.textContent = isArWa ? 'حفظ مزدوج مرتفع ×2' : 'High 2x Double-Save';
        } else if (resultClass === 'moderate_double_save') {
          badgeEl.textContent = isArWa ? 'حفظ مزدوج نشط' : 'Camera Roll Double-Save';
        } else {
          badgeEl.textContent = isArWa ? 'تراكم داخل واتساب' : 'WhatsApp Cache Focus';
        }
      }
      if (step1El) {
        if (saveOn) {
          step1El.innerHTML = isArWa
            ? 'أوقف التكرار القادم مجانًا: افتح <strong>إعدادات واتساب &larr; الدردشات</strong> وأوقف <strong>الحفظ في ألبوم الصور</strong>.'
            : 'Stop future double-saves free: open <strong>WhatsApp Settings &rarr; Chats</strong> and turn off <strong>Save to Photos</strong>.';
        } else {
          step1El.innerHTML = isArWa
            ? 'أحسنت بإيقافه! راجع فقط <strong>إعدادات واتساب &larr; التخزين والبيانات &larr; إدارة التخزين</strong> لحذف المقاطع المعاد توجيهها.'
            : 'Nice — keep <strong>Save to Photos</strong> off in <strong>WhatsApp Settings &rarr; Chats</strong>, and review <strong>Manage Storage</strong> for forwarded clips.';
        }
      }
      waApp.querySelectorAll('.wa-chip').forEach(function (chip) {
        var k = chip.getAttribute('data-wa');
        var v = chip.getAttribute('data-val');
        var on = waState[k] === v;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      return resultClass;
    };
    waApp.querySelectorAll('.wa-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var k = chip.getAttribute('data-wa');
        var v = chip.getAttribute('data-val');
        if (!k || !v) return;
        waState[k] = v;
        var rc = renderWaAudit();
        trackEvent('web_tool_used', { tool_name: 'whatsapp_calc', action: k + '_' + v, result_class: rc });
      });
    });
    renderWaAudit();
  }

  // Interactive 1-Screen Viral iCloud+ Rent vs. CleanSight Calculator (/icloud-vs-clean/ & /ar/icloud-vs-clean/).
  var icQuickApp = document.getElementById('icloudQuickApp');
  if (icQuickApp) {
    var isArIc = icQuickApp.getAttribute('data-lang') === 'ar' || document.documentElement.lang === 'ar';
    var IC_CURRENCIES = {
      USD: { enSym: '$', arSym: '$', arAfter: false, '50gb': 0.99, '200gb': 2.99, '2tb': 9.99, annual: 39.99, lifetime: 69.99 },
      GBP: { enSym: '£', arSym: '£', arAfter: false, '50gb': 0.99, '200gb': 2.99, '2tb': 8.99, annual: 29.99, lifetime: 69.99 },
      AED: { enSym: 'AED ', arSym: ' د.إ', arAfter: true, '50gb': 3.99, '200gb': 11.99, '2tb': 39.99, annual: 129.99, lifetime: 249.99 },
      QAR: { enSym: 'QAR ', arSym: ' ر.ق', arAfter: true, '50gb': 3.69, '200gb': 10.99, '2tb': 36.99, annual: 129.99, lifetime: 249.99 },
      SAR: { enSym: 'SAR ', arSym: ' ر.س', arAfter: true, '50gb': 3.99, '200gb': 12.99, '2tb': 44.99, annual: 99.99, lifetime: 149.99 },
      CAD: { enSym: 'CA$', arSym: 'CA$', arAfter: false, '50gb': 1.29, '200gb': 3.99, '2tb': 12.99, annual: 49.99, lifetime: 99.99 },
      AUD: { enSym: 'A$', arSym: 'A$', arAfter: false, '50gb': 1.49, '200gb': 4.49, '2tb': 14.99, annual: 59.99, lifetime: 109.99 }
    };
    var detectIcCurrency = function () {
      try {
        var tz = (Intl && Intl.DateTimeFormat) ? (Intl.DateTimeFormat().resolvedOptions().timeZone || '') : '';
        if (tz === 'Asia/Dubai') return 'AED';
        if (tz === 'Asia/Qatar') return 'QAR';
        if (tz === 'Asia/Riyadh') return 'SAR';
        if (tz === 'Europe/London' || tz === 'Europe/Belfast' || tz === 'Europe/Jersey' || tz === 'Europe/Guernsey' || tz === 'Europe/Isle_of_Man') return 'GBP';
        if (tz.indexOf('Australia/') === 0) return 'AUD';
        if (tz.indexOf('Canada/') === 0 || /Toronto|Vancouver|Edmonton|Montreal|Winnipeg|Halifax|St_Johns|Regina|Moncton/.test(tz)) return 'CAD';
      } catch (_) {}
      return isArIc ? 'AED' : 'USD';
    };
    var icState = { tier: '200gb', phones: '4-6', currency: detectIcCurrency() };
    var icCurrEl = document.getElementById('icQuickCurrency');
    var fmtIcMoney = function (n, cfg) {
      var num = Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (isArIc && cfg.arAfter) return num + cfg.arSym;
      if (isArIc) return '\u2066' + cfg.arSym + num + '\u2069';
      return cfg.enSym + num;
    };
    var renderIcQuick = function () {
      var cfg = IC_CURRENCIES[icState.currency] || IC_CURRENCIES.USD;
      var phoneCount = icState.phones === '1' ? 1 : (icState.phones === '2-3' ? 3 : 6);
      var monthly = cfg[icState.tier] || cfg['200gb'];
      // Apple iCloud+ 50 GB does not support Family Sharing (each iPhone pays separately); 200 GB & 2 TB share 1 family plan.
      var cloudMultiplier = icState.tier === '50gb' ? phoneCount : 1;
      var cloudFiveYr = monthly * 60 * cloudMultiplier;
      var cleanLifetime = cfg.lifetime;
      var savings = cloudFiveYr - cleanLifetime;
      var perPhoneAnnual = cfg.annual / (phoneCount * 12);
      var maxVal = Math.max(cloudFiveYr, cleanLifetime, 1);
      var cloudPct = Math.max(12, Math.min(100, Math.round((cloudFiveYr / maxVal) * 100)));
      var cleanPct = Math.max(12, Math.min(100, Math.round((cleanLifetime / maxVal) * 100)));

      var tierName = icState.tier === '50gb' ? '50 GB' : (icState.tier === '2tb' ? '2 TB' : '200 GB');
      var savLabelEl = document.getElementById('icQuickSavingsLabel');
      var savEl = document.getElementById('icQuickSavings');
      var badgeEl = document.getElementById('icQuickBadge');
      var cloudLblEl = document.getElementById('icQuickCloudLabel');
      var cloudTotEl = document.getElementById('icQuickCloudTotal');
      var cloudBarEl = document.getElementById('icQuickCloudBar');
      var cleanLblEl = document.getElementById('icQuickCleanLabel');
      var cleanTotEl = document.getElementById('icQuickCleanTotal');
      var cleanBarEl = document.getElementById('icQuickCleanBar');
      var annualEl = document.getElementById('icQuickAnnualNote');

      if (savings > 0) {
        var pctSaved = Math.round((savings / cloudFiveYr) * 100);
        if (savLabelEl) savLabelEl.textContent = isArIc ? 'التوفير التقديري خلال 5 سنوات' : 'Estimated 5-year savings';
        if (savEl) savEl.textContent = fmtIcMoney(savings, cfg);
        if (badgeEl) {
          badgeEl.className = 'wa-badge is-ok';
          badgeEl.textContent = isArIc
            ? ('توفير ' + pctSaved + '% · ' + (phoneCount === 1 ? 'جهاز واحد' : (phoneCount + ' أجهزة')))
            : ('Save ' + pctSaved + '% · ' + (phoneCount === 1 ? '1 iPhone' : (phoneCount + ' iPhones')));
        }
      } else {
        var avoid200 = (cfg['200gb'] * 60) - cleanLifetime;
        if (savLabelEl) savLabelEl.textContent = isArIc ? 'بدل الترقية إلى 200 GB (5 سنوات)' : 'Avoid 200 GB tier jump (5 yrs)';
        if (savEl) savEl.textContent = fmtIcMoney(avoid200, cfg);
        if (badgeEl) {
          badgeEl.className = 'wa-badge is-ok';
          badgeEl.textContent = isArIc ? 'يشمل حتى 6 أجهزة عائلية' : 'Covers up to 6 iPhones';
        }
      }

      if (cloudLblEl) {
        if (icState.tier === '50gb' && phoneCount > 1) {
          cloudLblEl.textContent = isArIc
            ? ('اشتراك \u2066iCloud+ 50 GB\u2069 (60 شهرًا × ' + phoneCount + ' أجهزة)')
            : ('iCloud+ 50 GB (60 mos × ' + phoneCount + ' individual plans)');
        } else {
          cloudLblEl.textContent = isArIc
            ? ('اشتراك \u2066iCloud+ ' + tierName + '\u2069 (60 شهرًا)')
            : ('iCloud+ ' + tierName + ' (60 months)');
        }
      }
      if (cloudTotEl) cloudTotEl.textContent = fmtIcMoney(cloudFiveYr, cfg);
      if (cloudBarEl) cloudBarEl.style.width = cloudPct + '%';

      if (cleanLblEl) {
        cleanLblEl.textContent = isArIc
          ? ('\u2066CleanSight\u2069 مدى الحياة (مرة واحدة · ' + (phoneCount === 1 ? 'حتى 6 أجهزة' : (phoneCount + ' أجهزة')) + ')')
          : ('CleanSight Lifetime (once · ' + (phoneCount === 1 ? 'up to 6 iPhones' : (phoneCount + ' iPhones')) + ')');
      }
      if (cleanTotEl) cleanTotEl.textContent = fmtIcMoney(cleanLifetime, cfg);
      if (cleanBarEl) cleanBarEl.style.width = cleanPct + '%';

      if (annualEl) {
        var annStr = fmtIcMoney(cfg.annual, cfg);
        var perStr = fmtIcMoney(perPhoneAnnual, cfg);
        if (isArIc) {
          annualEl.textContent = phoneCount === 1
            ? ('أو الباقة السنوية: ' + annStr + '/سنة (' + perStr + '/شهر — وتشمل حتى 6 أجهزة عائلية) مع حاجب Safari وفلتر SMS.')
            : ('أو الباقة السنوية العائلية: ' + annStr + '/سنة (' + perStr + '/شهر لكل آيفون × ' + phoneCount + ' أجهزة) مع حاجب Safari وفلتر SMS.');
        } else {
          annualEl.textContent = phoneCount === 1
            ? ('Or Annual Pro: ' + annStr + '/yr (' + perStr + '/mo — Family Sharing covers up to 6 iPhones) + Safari Blocker & SMS Filter.')
            : ('Or Family Annual: ' + annStr + '/yr (' + perStr + '/mo per iPhone across ' + phoneCount + ' devices) + Safari Blocker & SMS Filter.');
        }
      }

      if (icCurrEl && icCurrEl.value !== icState.currency) icCurrEl.value = icState.currency;
      icQuickApp.querySelectorAll('.ic-chip').forEach(function (chip) {
        var k = chip.getAttribute('data-ic');
        var v = chip.getAttribute('data-val');
        var on = icState[k] === v;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      return icState.tier + '_' + icState.phones.replace('-', '_');
    };

    icQuickApp.querySelectorAll('.ic-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var k = chip.getAttribute('data-ic');
        var v = chip.getAttribute('data-val');
        if (!k || !v) return;
        icState[k] = v;
        var rc = renderIcQuick();
        trackEvent('web_tool_used', { tool_name: 'icloud_calc', action: k + '_' + v.replace('-', '_'), result_class: rc });
      });
    });
    if (icCurrEl) {
      icCurrEl.addEventListener('change', function () {
        var next = icCurrEl.value;
        if (!next || !IC_CURRENCIES[next] || next === icState.currency) return;
        icState.currency = next;
        var rc = renderIcQuick();
        trackEvent('web_tool_used', { tool_name: 'icloud_calc', action: 'currency_' + next.toLowerCase(), result_class: rc });
      });
    }
    renderIcQuick();
  }
})();
