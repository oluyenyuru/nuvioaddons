const fs = require("fs");

const MANIFEST_PATH = "./manifest.json";
const COMMON_TLDS = [".com", ".net", ".org", ".to", ".app", ".one", ".now", ".top", ".tv", ".cc", ".me", ".film", ".ru"];

function generateCandidates(candidates) {
  const expanded = new Set(candidates);

  for (const rawUrl of candidates) {
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname;

      const numMatch = host.match(/^([a-z0-9-]+?)(\d+)(\.[a-z.]+)$/i);
      if (numMatch) {
        const [, prefix, numStr, tld] = numMatch;
        const baseNum = parseInt(numStr, 10);
        for (let i = 1; i <= 10; i++) {
          expanded.add(`${parsed.protocol}//${prefix}${baseNum + i}${tld}`);
        }
      }

      const domainBaseMatch = host.match(/^([a-z0-9-]+)\.[a-z.]+$/i);
      if (domainBaseMatch) {
        const baseName = domainBaseMatch[1];
        for (const tld of COMMON_TLDS) {
          expanded.add(`${parsed.protocol}//${baseName}${tld}`);
        }
      }
    } catch {
      // Geçersiz URL varsa atla
    }
  }

  return Array.from(expanded);
}

async function checkDomain(url, checkPath = "/", pattern = ".") {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  const targetUrl = `${url.replace(/\/+$/, "")}${checkPath}`;

  try {
    const res = await fetch(targetUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml"
      }
    });
    clearTimeout(timeout);

    if (!res.ok) return null;

    const finalOrigin = new URL(res.url).origin;
    const html = await res.text();
    const regex = new RegExp(pattern, "i");

    const isBlockedOrParked = /domain satılık|parked|suspended|bu alan adı|erişime engellenmiştir/i.test(html);
    if (regex.test(html) && !isBlockedOrParked) {
      return finalOrigin;
    }
  } catch {
    clearTimeout(timeout);
  }
  return null;
}

async function run() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  let updatedCount = 0;

  for (const scraper of manifest.scrapers) {
    if (!scraper.domainConfig || !scraper.domainConfig.candidates?.length) {
      console.log(`[ATLANDI] ${scraper.name}: domainConfig tanımlı değil.`);
      continue;
    }

    const candidates = generateCandidates(scraper.domainConfig.candidates);
    const checkPath = scraper.domainConfig.checkPath || "/";
    const pattern = scraper.domainConfig.validatorPattern || ".";
    let found = false;

    for (const candidate of candidates) {
      const activeOrigin = await checkDomain(candidate, checkPath, pattern);
      if (activeOrigin) {
        found = true;
        if (scraper.domainConfig.candidates[0] !== activeOrigin) {
          console.log(`[GÜNCELLENDİ] ${scraper.name}: ${scraper.domainConfig.candidates[0]} -> ${activeOrigin}`);
          scraper.domainConfig.candidates = [
            activeOrigin,
            ...scraper.domainConfig.candidates.filter((c) => c !== activeOrigin)
          ];

          const hostname = new URL(activeOrigin).hostname;
          if (scraper.logo && scraper.logo.includes("domain=")) {
            scraper.logo = scraper.logo.replace(/domain=[^&]+/, `domain=${hostname}`);
          }
          updatedCount++;
        } else {
          console.log(`[AKTİF] ${scraper.name}: ${activeOrigin}`);
        }
        break;
      }
    }

    if (!found) {
      console.warn(`[UYARI] ${scraper.name}: Çalışan güncel adres bulunamadı!`);
    }
  }

  if (updatedCount > 0) {
    const [major, minor] = manifest.version.split(".").map(Number);
    manifest.version = `${major}.${(minor || 0) + 1}`;
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    console.log(`\nToplam ${updatedCount} site güncellendi. Yeni manifest versiyonu: ${manifest.version}`);
  } else {
    console.log("\nTüm siteler güncel, değişiklik yapılmadı.");
  }
}

run();
