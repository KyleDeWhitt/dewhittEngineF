// Remembers how a visitor found the site, so a lead can say "came from Instagram".
// Recorded once per visit at page load. A new tagged link (?utm_source=...) or a new
// outside referrer replaces the old one; plain internal browsing keeps it.
// Stored only in this visitor's browser and sent only if they submit the lead form.
const KEY = 'ddLeadSource';

const clip = (s, n) => (s ? String(s).slice(0, n) : '');

export function captureLeadSource() {
  try {
    const url = new URL(window.location.href);
    const p = url.searchParams;
    let referrer = '';
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      if (ref && ref.hostname !== url.hostname) referrer = ref.hostname;
    } catch { /* bad referrer: ignore */ }

    const tagged = p.get('utm_source') || p.get('utm_medium') || p.get('utm_campaign');
    if (!tagged && !referrer && localStorage.getItem(KEY)) return;

    localStorage.setItem(KEY, JSON.stringify({
      utmSource: clip(p.get('utm_source'), 100),
      utmMedium: clip(p.get('utm_medium'), 100),
      utmCampaign: clip(p.get('utm_campaign'), 100),
      referrer: clip(referrer, 300),
      landingPage: clip(url.pathname + url.search, 300),
    }));
  } catch { /* storage blocked (private mode etc.): skip tracking */ }
}

export function getLeadSource() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
