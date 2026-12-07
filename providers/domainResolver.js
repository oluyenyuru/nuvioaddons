const MANIFEST_URL = "https://raw.githubusercontent.com/oluyenyuru/nuvioaddons/refs/heads/main/manifest.json";
let cachedManifest = null;

async function getActiveBaseUrl(scraperId, fallbackUrl) {
  try {
    if (!cachedManifest) {
      const res = await fetch(MANIFEST_URL);
      if (res.ok) cachedManifest = await res.json();
    }
    const scraper = cachedManifest?.scrapers?.find((s) => s.id === scraperId);
    const candidates = scraper?.domainConfig?.candidates || [fallbackUrl];

    for (const url of candidates) {
      try {
        const check = await fetch(url, { redirect: "follow" });
        if (check.ok) return new URL(check.url).origin;
      } catch {}
    }
  } catch {}

  return fallbackUrl;
}

module.exports = { getActiveBaseUrl };
