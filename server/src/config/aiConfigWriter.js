const AI_CONFIG_COLLECTION = "serverConfig";
const AI_CONFIG_DOCUMENT = "ai";

async function writeAiConfig({ db, projectId, expectedProjectId, apiKey }) {
  const targetProjectId = String(projectId || "").trim();
  const activeProjectId = String(expectedProjectId || "").trim();
  const secret = String(apiKey || "").trim();

  if (!targetProjectId) {
    throw new Error("Provide the Firebase target with --project <project-id>.");
  }

  if (!activeProjectId || targetProjectId !== activeProjectId) {
    throw new Error(
      `Target project ${targetProjectId} does not match configured Firebase project ${activeProjectId || "(unset)"}.`,
    );
  }

  if (!secret) {
    throw new Error(
      "ANTHROPIC_API_KEY is required in the environment; the key is never read from a command-line argument.",
    );
  }

  await db
    .collection(AI_CONFIG_COLLECTION)
    .doc(AI_CONFIG_DOCUMENT)
    .set({ anthropicApiKey: secret }, { merge: true });
}

module.exports = { writeAiConfig };
