const fields = [
  "API_KEY",
  "AUTH_DOMAIN",
  "PROJECT_ID",
  "STORAGE_BUCKET",
  "MESSAGING_SENDER_ID",
  "APP_ID",
];

function invalidWebSettings(env) {
  const invalid = fields
    .map((field) => "REACT_APP_FIREBASE_" + field)
    .filter((name) => {
      const value = env[name] || "";
      if (name === "REACT_APP_FIREBASE_API_KEY" && !/^[\w-]{20,}$/.test(value)) return true;
      return !value || /\s|^your_|^example-project-id$/i.test(value);
    });

  const api = env.REACT_APP_API_BASE_URL;
  if (api && !/^\/api\/?$/.test(api)) {
    try {
      const url = new URL(api);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !/^\/api\/?$/.test(url.pathname)
      ) {
        invalid.push("REACT_APP_API_BASE_URL");
      }
    } catch {
      invalid.push("REACT_APP_API_BASE_URL");
    }
  }
  return invalid;
}

module.exports = { invalidWebSettings };
