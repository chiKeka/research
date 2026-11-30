// Cloudflare Web Analytics (manual setup for DNS-only custom domains).
// This public site identifier is not an API credential.
(() => {
  const { origin, pathname, search, hash } = window.location;
  const publicSection = /^\/(?:about|concepts|frameworks|laboratory|ledger|methodology|projects|reference|research|writing)(?:\/|$)/;
  const privateSegment = /\/(?:admin|private|preview|account|api)(?:\/|$)/i;
  if (origin !== 'https://brunochikeka.com' || search || hash ||
      (pathname !== '/' && !publicSection.test(pathname)) ||
      privateSegment.test(pathname) || navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1' ||
      document.querySelector('script[data-cf-beacon]')) return;
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.setAttribute('data-cf-beacon', JSON.stringify({
    token: '4ab501027c194a8495af2ab024175231',
    spa: false
  }));
  document.body.appendChild(beacon);
})();
