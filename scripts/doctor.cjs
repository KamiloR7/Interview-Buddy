const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const { parseEnv } = require("node:util");
const { spawnSync } = require("node:child_process");
const { invalidWebSettings } = require("../src/config/webConfig");
const { projectId, serverPort } = require("../server/src/config/startup");
const root = path.resolve(__dirname, "..");
const server = path.join(root, "server");

function environment(files) {
  const env = {};
  for (const file of files) {
    const name = path.join(root, file);
    if (fs.existsSync(name)) Object.assign(env, parseEnv(fs.readFileSync(name, "utf8")));
  }
  return { ...env, ...process.env };
}

function installed(dir) {
  const pkg = require(path.join(dir, "package.json"));
  const lock = require(path.join(dir, "package-lock.json"));
  return Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).every((name) => {
    const key = "node_modules/" + name;
    const manifest = path.join(dir, key, "package.json");
    return (
      fs.existsSync(manifest) &&
      JSON.parse(fs.readFileSync(manifest, "utf8")).version === lock.packages[key]?.version
    );
  });
}

function canBind(port, host) {
  return new Promise((resolve) => {
    const listener = net.createServer();
    listener.once("error", () => resolve(false));
    listener.listen(port, host, () => listener.close(() => resolve(true)));
  });
}

async function available(port) {
  // On Windows a wildcard bind can succeed alongside an existing loopback listener.
  return (
    (await canBind(port)) &&
    (await canBind(port, "localhost")) &&
    (await canBind(port, "127.0.0.1"))
  );
}

async function localChecks() {
  let ok = true;
  function check(valid, label, fix) {
    if (!valid) ok = false;
    console.log(valid ? "PASS" : "FAIL", label, valid ? "" : "— " + fix);
  }
  check(process.versions.node.startsWith("24."), "Node.js", "Install Node 24.");
  check(/^npm\/11\./.test(process.env.npm_config_user_agent || ""), "npm", "Run with npm 11.");
  for (const dir of [root, server]) {
    check(
      installed(dir),
      dir === root ? "Frontend dependencies" : "Backend dependencies",
      "Run npm run setup.",
    );
  }
  const web = environment([".env", ".env.development", ".env.local", ".env.development.local"]);
  const api = environment(["server/.env"]);
  const invalid = invalidWebSettings(web);
  check(!invalid.length, "Web configuration", "Check .env.local — " + invalid.join(", "));
  const webPort = Number(web.PORT || 3000);
  const validWebPort = Number.isInteger(webPort) && webPort > 0 && webPort <= 65535;
  check(validWebPort, "Frontend port", "Set PORT in .env.local to a valid port or leave it unset.");
  let port;
  let ready = false;
  try {
    port = serverPort(api);
    const id = projectId(api);
    ready = id === web.REACT_APP_FIREBASE_PROJECT_ID;
    check(ready, "Firebase project", "Match FIREBASE_PROJECT_ID to REACT_APP_FIREBASE_PROJECT_ID.");
  } catch (error) {
    check(false, "Backend configuration", error.message);
  }
  check(
    (api.CLIENT_ORIGIN || "http://localhost:3000") === "http://localhost:" + webPort,
    "CLIENT_ORIGIN",
    "Match CLIENT_ORIGIN to the frontend localhost origin.",
  );
  if (port) {
    check(
      (web.REACT_APP_API_BASE_URL || "http://localhost:5001/api").replace(/\/$/, "") ===
        "http://localhost:" + port + "/api",
      "Local API URL",
      "Match REACT_APP_API_BASE_URL to the local backend port.",
    );
  }
  for (const p of new Set([validWebPort && webPort, port].filter(Boolean))) {
    check(await available(p), "Port " + p, "Stop the process using this port before npm run dev.");
  }
  check(port !== webPort, "Distinct ports", "Choose a different backend PORT.");
  return { ok, port, webPort, ready, api };
}

function probe(api) {
  if (api.FIRESTORE_EMULATOR_HOST || api.FIREBASE_AUTH_EMULATOR_HOST) {
    console.error(
      "Firebase checks skipped. Unset emulator overrides to verify the shared project.",
    );
    return false;
  }
  // Keep all SDK output private. Only fixed status markers cross this boundary.
  const result = spawnSync(process.execPath, [path.join(__dirname, "firebase-check.cjs")], {
    cwd: server,
    // Load server/.env inside Node, as the backend does, after runtime startup.
    encoding: "utf8",
    timeout: 30000,
    killSignal: "SIGKILL",
  });
  const markers = (result.stdout || "").split(/\r?\n/);
  for (const [name, fix] of [
    ["Credentials", "Check ADC login and credential overrides."],
    ["Firestore", "Check network access and datastore.entities.get."],
    ["Firebase Auth", "Check firebaseauth.users.get and the ADC OAuth client."],
  ]) {
    console.log(markers.includes(name) ? "PASS " + name : "Unverified " + name + " — " + fix);
  }
  if (result.error) console.error("Firebase probe failed to start or timed out.");
  return (
    result.status === 0 &&
    ["Credentials", "Firestore", "Firebase Auth"].every((name) => markers.includes(name))
  );
}

if (require.main === module) {
  localChecks()
    .then(({ ok, ready, api }) => {
      const connected = ready && installed(server) && probe(api);
      if (!connected) console.error("Firebase checks incomplete. See RUN_PROJECT.md.");
      if (!ok || !connected) process.exitCode = 1;
    })
    .catch(() => {
      console.error("Unable to check local files. Use Node 24 and rerun npm run setup.");
      process.exitCode = 1;
    });
}
module.exports = { localChecks, available, installed, probe };
