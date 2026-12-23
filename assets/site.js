// CleanSight site — no dependencies.
(function () {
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

  // Sticky download bar on phones: hidden while hero/close button is on screen,
  // or shown after 180px scroll on SEO guides & free-tool pages.
  var bar = document.getElementById('stickyCta');
  var heroCta = document.getElementById('heroCta');
  var closeCta = document.getElementById('closeCta');
  if (bar) {
    var link = bar.querySelector('a');
    var setBar = function (show) {
      bar.classList.toggle('show', show);
      if (link) {
        if (show) link.removeAttribute('tabindex'); else link.setAttribute('tabindex', '-1');
      }
    };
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
    [photosEl, videosEl, shotsEl].forEach(function (el) {
      if (el) el.addEventListener('input', recalc);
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
      USD: { sym: '$', after: false, '200gb': 2.99, '2tb': 9.99, lifetime: 49.99 },
      SAR: { sym: ' SAR', after: true, '200gb': 14.99, '2tb': 44.99, lifetime: 149.99 },
      AED: { sym: ' AED', after: true, '200gb': 14.99, '2tb': 44.99, lifetime: 149.99 }
    };
    var fmtMoney = function (n, cfg) {
      var s = n.toFixed(2);
      return cfg.after ? s + cfg.sym : cfg.sym + s;
    };
    var icSharePngBtn = document.getElementById('icSharePngBtn');
    var icShareXBtn = document.getElementById('icShareXBtn');
    var icShareStatus = document.getElementById('icShareStatus');
    var currentIc = { cfg: prices.USD, monthly: 2.99, yrs: 5, months: 60, cloudTotal: 179.4, diff: 129.41, tierLabel: 'iCloud+ 200 GB' };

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
    };
    [curEl, tierEl, yrsEl].forEach(function (el) {
      if (el) {
        el.addEventListener('input', recalcIc);
        el.addEventListener('change', recalcIc);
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
    ];
    var actionReq = ['click here', 'tap here', 'verify now', 'update now', 'pay now', 'اضغط هنا', 'حدث بياناتك', 'تفعيل الحساب', 'سدد الرسوم', 'اكد هويتك'];
    var impersonation = [
      'aramex', 'smsa', 'dhl', 'fedex', 'usps', 'royal mail', 'evri', 'post office',
      'absher', 'nafath', 'mada', 'alrajhi', 'snb', 'stc pay', 'qnb', 'emirates nbd',
      'ارامكس', 'سمسا', 'سبل', 'البريد السعودي', 'ابشر', 'نفاذ', 'مدى', 'الراجحي', 'الاهلي', 'بنك'
    ];
    var credLures = ['enter your otp', 'share your code', 'confirm your pin', 'update billing details', 'ادخل رمز التحقق', 'تحديث بيانات الدفع', 'كلمة المرور', 'الرقم السري'];
    var promoTerms = ['reply stop to opt out', 'text stop to unsubscribe', 'use promo code', 'limited time offer', 'flash sale', '% off today', 'للالغاء ارسل', 'كود الخصم', 'عرض لفترة محدودة', 'تخفيضات حتى'];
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

      if (verdict === 'junk') {
        scamResult.className = 'tool-result is-warn';
        scamResult.innerHTML = (isArScam
          ? '<strong>تحذير: احتيال عالي الخطورة (يُحظر تلقائيًا إلى الرسائل المزعجة في CleanSight)</strong><span class="fine">لا تضغط على الرابط ولا تشارك أي رمز تحقق. افحص هذه الرسالة محليًا — لم يُرفع أي نص للإنترنت.</span>'
          : '<strong>High-Risk Phishing / Junk (Automatically filtered to Junk by CleanSight)</strong><span class="fine">Do not tap the link or enter an OTP. Checked 100% locally in your browser — zero text uploaded.</span>') + listHtml;
      } else if (verdict === 'promotion') {
        scamResult.className = 'tool-result is-promo';
        scamResult.innerHTML = isArScam
          ? '<strong>رسالة ترويجية / تسويقية (تُفرز تلقائيًا إلى العروض الترويجية)</strong><span class="fine">تطابق أنماط الحملات التسويقية دون مؤشرات تصيّد خطيرة. فحص محلي بالكامل.</span>'
          : '<strong>Promotional / Marketing SMS (Sorted into Promotions)</strong><span class="fine">Matches bulk promotional phrasing without high-risk phishing indicators. Checked 100% locally.</span>';
      } else {
        scamResult.className = 'tool-result is-ok';
        scamResult.innerHTML = (isArScam
          ? '<strong>لا توجد علامات احتيال مطابقة لقواعد الفلتر</strong><span class="fine">مع ذلك، تحقق دائمًا من المرسل قبل فتح أي رابط أو مشاركة رمز تحقق. فحص محلي بالكامل.</span>'
          : '<strong>No known phishing patterns matched</strong><span class="fine">Still verify the sender directly before opening unfamiliar links or sharing verification codes. Checked 100% locally.</span>') + listHtml;
      }
    };

    scamForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      inspectSms(scamInput.value);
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
        inspectSms(scamInput.value);
      });
    });
  }
})();
