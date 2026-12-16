function projectId(env) {
  const id = env.FIREBASE_PROJECT_ID;
  if (!id || /\s|^example-project-id$|^your_/i.test(id)) {
    throw new Error(
      "Set FIREBASE_PROJECT_ID in server/.env to the Firebase web project ID. See RUN_PROJECT.md.",
    );
  }
  return id;
}

function serverPort(env) {
  const port = env.PORT ?? "5001";
  if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("Set PORT in server/.env to a number between 1 and 65535 (default 5001).");
  }
  return Number(port);
}

module.exports = { projectId, serverPort };
