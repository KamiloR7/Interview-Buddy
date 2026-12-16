const admin = require("firebase-admin");

function getCredential() {
  const inlineServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;

  if (inlineServiceAccount) {
    try {
      return admin.credential.cert(JSON.parse(inlineServiceAccount));
    } catch (error) {
      throw new Error(
        "FIREBASE_SERVICE_ACCOUNT_JSON is present but is not a usable service account. For individual ADC, unset it and run npm run doctor."
      );
    }
  }

  // Uses individual Application Default Credentials locally, or the platform-provided
  // service account when deployed to Google/Firebase infrastructure.
  return admin.credential.applicationDefault();
}

if (!admin.apps.length) {
  const projectId = require("./config/startup").projectId(process.env);
  admin.initializeApp({
    credential: getCredential(),
    projectId,
  });
}

const db = admin.firestore();

db.settings({ ignoreUndefinedProperties: true });

module.exports = { admin, db };
