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
    var recalcIc = function () {
      var cfg = prices[curEl.value] || prices.USD;
      var monthly = cfg[tierEl.value] || cfg['200gb'];
      var yrs = Number(yrsEl.value) || 3;
      var months = yrs * 12;
      var cloudTotal = monthly * months;
      var diff = cloudTotal - cfg.lifetime;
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
  }
})();
