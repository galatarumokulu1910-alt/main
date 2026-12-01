(function () {
  if (typeof window === 'undefined') return;
  if (/^\/((en|el)\/)?admin(\/|$)/.test(window.location.pathname)) return;

  var GA4_ID = 'G-6YP8XXW6ZC';
  var GTM_ID = 'GTM-T35BVWKR';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () {
    window.dataLayer.push(arguments);
  };

  window.gtag('js', new Date());
  window.gtag('config', GA4_ID);

  // Load Google Analytics 4 (gtag.js)
  var gaScript = document.createElement('script');
  gaScript.async = true;
  gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_ID);
  document.head.appendChild(gaScript);

  // Load Google Tag Manager container
  window.dataLayer.push({
    'gtm.start': new Date().getTime(),
    event: 'gtm.js',
  });
  var gtmScript = document.createElement('script');
  gtmScript.async = true;
  gtmScript.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(GTM_ID);
  document.head.appendChild(gtmScript);
})();
