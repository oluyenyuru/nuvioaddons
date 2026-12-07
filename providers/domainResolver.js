const MANIFEST_URL = "https://raw.githubusercontent.com/oluyenyuru/nuvioaddons/refs/heads/main/manifest.json";
let cachedManifest = null;

async function getManifest() {
  if (cachedManifest) return cachedManifest;
  const res = await fetch(MANIFEST_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Manifest alinamadi: ${res.status}`);
  }
  cachedManifest = await res.json();
  return cachedManifest;
}

async function getActiveBaseUrl(scraperIdOrFilename, fallbackUrl) {
  try {
    const manifest = await getManifest();
    const scrapers = manifest?.scrapers || [];

    const scraper = scrapers.find(
      (s) => s.id === scraperIdOrFilename || s.filename === scraperIdOrFilename
    );

    const candidates = scraper?.domainConfig?.candidates?.length
      ? scraper.domainConfig.candidates
      : [fallbackUrl].filter(Boolean);

    for (const url of candidates) {
      try {
        const check = await fetch(url, { redirect: "follow" });
        if (check.ok) {
          return new URL(check.url).origin;
        }
      } catch {
        // Sıradaki adayı dene
      }
    }
  } catch {
    // Manifest okunamazsa yedek adrese düş
  }

  return fallbackUrl;
}

module.exports = { getActiveBaseUrl, getManifest };
