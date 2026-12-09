// زر تثبيت تطبيق لحظة: يستخدم طلب التثبيت الرسمي من المتصفح لو متاح،
// ولو مش متاح (آيفون أو متصفح داخلي زي واتساب) يوضح الخطوات.
(function () {
  'use strict';

  var DISMISS_KEY = 'lahza_install_dismissed_at';
  var BTN_ID = 'lahza-install-btn';
  var HELP_ID = 'lahza-install-help';
  var deferredPrompt = null;
  var started = false;

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  function dismissedRecently() {
    try {
      var t = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
      return Boolean(t) && Date.now() - t < 3 * 24 * 60 * 60 * 1000;
    } catch (e) {
      return false;
    }
  }

  function rememberDismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (e) {
      /* ignore */
    }
  }

  function inAppBrowser() {
    var ua = navigator.userAgent || '';
    return /WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger/i.test(ua);
  }

  function removeHelp() {
    var help = document.getElementById(HELP_ID);
    if (help) help.remove();
  }

  function showHelp() {
    if (document.getElementById(HELP_ID)) return;
    var box = document.createElement('div');
    box.id = HELP_ID;
    box.dir = 'rtl';
    box.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:132px;z-index:2147483001;' +
      'background:#fff;color:#0F1F3D;border-radius:18px;padding:14px 16px 12px;' +
      'box-shadow:0 16px 40px rgba(9,24,66,.28);border:1px solid #D4E1F7;' +
      'font:600 13px/1.75 -apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;';

    var text = document.createElement('p');
    text.style.cssText = 'margin:0 0 8px;';
    text.textContent = inAppBrowser()
      ? 'التثبيت مش شغال جوه متصفح واتساب. اضغط زر ⋮ فوق واختار "فتح في Chrome"، وبعدها اضغط زر "تثبيت التطبيق".'
      : 'لتثبيت التطبيق: من قائمة ⋮ فوق اختار "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية". على الآيفون: زر المشاركة ثم "إضافة إلى الشاشة الرئيسية".';
    box.appendChild(text);

    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'تمام';
    close.style.cssText =
      'background:#EAF1FC;color:#12337F;border:0;border-radius:999px;padding:8px 18px;' +
      'font:800 13px -apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;cursor:pointer;';
    close.addEventListener('click', removeHelp);
    box.appendChild(close);

    document.body.appendChild(box);
  }

  function isMobile() {
    return (
      /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent || '') ||
      (navigator.maxTouchPoints || 0) > 1
    );
  }

  function renderButton() {
    if (isStandalone() || dismissedRecently() || document.getElementById(BTN_ID)) return;
    if (!isMobile() && !deferredPrompt) return;

    var btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.type = 'button';
    btn.setAttribute('aria-label', 'تثبيت تطبيق لحظة على الجهاز');
    btn.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:76px;z-index:2147483000;' +
      'background:#12337F;color:#fff;border:0;border-radius:999px;padding:12px 44px 12px 16px;' +
      'font:800 14px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Tahoma,sans-serif;' +
      'box-shadow:0 12px 30px rgba(9,24,66,.35);direction:rtl;cursor:pointer;text-align:center;';

    var label = document.createElement('span');
    label.textContent = 'ثبّت تطبيق لحظة على تليفونك';
    btn.appendChild(label);

    var close = document.createElement('span');
    close.setAttribute('role', 'button');
    close.setAttribute('aria-label', 'إخفاء');
    close.textContent = '×';
    close.style.cssText =
      'position:absolute;left:10px;top:50%;transform:translateY(-50%);width:26px;height:26px;' +
      'border-radius:999px;background:rgba(255,255,255,.18);display:flex;align-items:center;' +
      'justify-content:center;font:700 16px/1 sans-serif;';
    close.addEventListener('click', function (e) {
      e.stopPropagation();
      rememberDismiss();
      btn.remove();
      removeHelp();
    });
    btn.appendChild(close);

    btn.addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        var choice = deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.finally) {
          choice.finally(function () {
            btn.remove();
          });
        } else {
          btn.remove();
        }
        return;
      }
      showHelp();
    });

    document.body.appendChild(btn);
  }

  // شاشة البداية بتغطي الشاشة؛ نستنى لحد ما تختفي قبل ما نظهر زر التثبيت.
  function splashVisible() {
    if (document.documentElement.getAttribute('data-lahza-splash') === '1') return true;
    try {
      var els = document.body.getElementsByTagName('*');
      for (var i = 0; i < els.length; i++) {
        var z = els[i].style && els[i].style.zIndex;
        if (z && Number(z) > 1000000) return true;
      }
    } catch (e) {
      /* ignore */
    }
    return false;
  }

  function whenSplashGone(cb) {
    var startedAt = Date.now();
    var seenSplash = false;
    (function tick() {
      var vis = splashVisible();
      if (vis) seenSplash = true;
      if (seenSplash && !vis) {
        cb();
        return;
      }
      // React may not have painted the splash yet: give it a moment before deciding there is none.
      if (!seenSplash && Date.now() - startedAt < 2500) {
        setTimeout(tick, 150);
        return;
      }
      if (!seenSplash) {
        cb();
        return;
      }
      if (Date.now() - startedAt > 15000) {
        cb();
        return;
      }
      setTimeout(tick, 300);
    })();
  }

  function start() {
    if (started) return;
    started = true;
    renderButton();
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    whenSplashGone(start);
  });

  window.addEventListener('appinstalled', function () {
    var btn = document.getElementById(BTN_ID);
    if (btn) btn.remove();
    removeHelp();
  });

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    whenSplashGone(start);
  } else {
    window.addEventListener('load', function () {
      whenSplashGone(start);
    });
  }
})();
