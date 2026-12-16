const { randomUUID } = require("node:crypto");
const { writeSync } = require("node:fs");

async function verify({ admin, db }, report) {
  await admin.app().options.credential.getAccessToken();
  report("Credentials");
  const results = await Promise.allSettled([
    db
      .doc("onboardingChecks/" + randomUUID())
      .get()
      .then(() => report("Firestore")),
    admin
      .auth()
      .getUser("probe-" + randomUUID())
      .catch((error) => {
        if (error.code !== "auth/user-not-found") throw error;
      })
      .then(() => report("Firebase Auth")),
  ]);
  return results.every((result) => result.status === "fulfilled");
}

if (require.main === module) {
  const { createRequire } = require("node:module");
  const fromServer = createRequire(require.resolve("../server/package.json"));
  fromServer("dotenv").config();
  verify(require("../server/src/firebaseAdmin"), (name) => writeSync(1, name + "\n"))
    .then((ok) => process.exit(ok ? 0 : 1))
    .catch(() => process.exit(1));
}
module.exports = { verify };
