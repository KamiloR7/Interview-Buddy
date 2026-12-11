const { db } = require("../firebaseAdmin");

const CONFIG_CACHE_TTL_MS = 60 * 1000;
let cachedConfig = null;
let cacheExpiresAt = 0;

async function getAiConfig() {
  if (cachedConfig && Date.now() < cacheExpiresAt) {
    return cachedConfig;
  }

  const snapshot = await db.collection("serverConfig").doc("ai").get();

  if (!snapshot.exists) {
    const error = new Error("AI configuration was not found in Firestore at serverConfig/ai.");
    error.statusCode = 503;
    throw error;
  }

  const config = snapshot.data();

  if (!config.anthropicApiKey) {
    const error = new Error("Anthropic API key is missing from Firestore configuration.");
    error.statusCode = 503;
    throw error;
  }

  cachedConfig = config;
  cacheExpiresAt = Date.now() + CONFIG_CACHE_TTL_MS;

  return cachedConfig;
}

module.exports = {
  getAiConfig,
  CONFIG_CACHE_TTL_MS,
};
