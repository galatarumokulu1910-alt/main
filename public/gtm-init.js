(function () {
  if (typeof window === 'undefined') return;
  if (/^\/((en|el)\/)?admin(\/|$)/.test(window.location.pathname)) return;

  var GA4_ID = 'G-6YP8XXW6ZC';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  window.gtag('js', new Date());
  window.gtag('config', GA4_ID);

  var loaded = false;
  function loadGtag() {
    if (loaded) return;
    loaded = true;
    var gaScript = document.createElement('script');
    gaScript.async = true;
    gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_ID);
    document.head.appendChild(gaScript);
  }

  // Defer gtag.js download off the critical LCP/TBT path; flush immediately on first interaction or idle
  ['pointerdown', 'keydown', 'scroll'].forEach(function (evt) {
    window.addEventListener(evt, loadGtag, { once: true, passive: true });
  });

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(loadGtag, { timeout: 2000 });
  } else {
    window.addEventListener('load', function () {
      window.setTimeout(loadGtag, 300);
    }, { once: true });
  }
})();
