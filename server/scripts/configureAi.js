require("dotenv").config();

const { admin, db } = require("../src/firebaseAdmin");
const { writeAiConfig } = require("../src/config/aiConfigWriter");

function getTargetProjectId(args) {
  const projectIndex = args.indexOf("--project");
  const projectId = projectIndex >= 0 ? args[projectIndex + 1] : "";

  if (!projectId || projectId.startsWith("--")) {
    throw new Error("Usage: npm run configure-ai -- --project <project-id>");
  }

  if (args.length !== 2) {
    throw new Error("Usage: npm run configure-ai -- --project <project-id>");
  }

  return projectId;
}

async function main() {
  const projectId = getTargetProjectId(process.argv.slice(2));
  const activeProjectId = admin.app().options.projectId;

  await writeAiConfig({
    db,
    projectId,
    expectedProjectId: activeProjectId,
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  console.log(
    `Anthropic configuration updated in Firestore project ${projectId} (serverConfig/ai).`,
  );
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
