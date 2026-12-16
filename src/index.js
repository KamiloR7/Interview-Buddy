const { invalidWebSettings } = require("./config/webConfig");

function showConfigurationError(detail) {
  const root = document.getElementById("root");
  root.setAttribute("role", "alert");
  root.textContent =
    "Interview Buddy could not start. " +
    detail +
    " Check .env.local against the Firebase web configuration, then restart the frontend. See RUN_PROJECT.md.";
}

const invalid = invalidWebSettings(process.env);
if (invalid.length) {
  showConfigurationError("Missing or invalid settings — " + invalid.join(", ") + ".");
} else {
  // Static imports would initialize Firebase before validation runs.
  try {
    require("./bootstrap");
  } catch (error) {
    if (!error.code?.startsWith("auth/") && !error.code?.startsWith("app/")) {
      throw error;
    }
    showConfigurationError("Firebase initialization failed.");
  }
}
