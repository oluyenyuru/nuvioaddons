const { getActiveBaseUrl } = require("./domainResolver");

async function getStreams(mediaType, id) {
  const baseUrl = await getActiveBaseUrl("patron-dizipal", "https://dizipal2063.com");
  // Buradan itibaren baseUrl değişkenini kullanarak istek at
  return [];
}

module.exports = { getStreams };
