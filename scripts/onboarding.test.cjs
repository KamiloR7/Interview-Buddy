const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const net = require("node:net");
const { EventEmitter, once } = require("node:events");
const { parseEnv } = require("node:util");
const { setup } = require("./setup.cjs");
const { supervise } = require("./dev.cjs");
const { available, installed } = require("./doctor.cjs");
const { verify } = require("./firebase-check.cjs");
const { invalidWebSettings } = require("../src/config/webConfig");
const { projectId, serverPort } = require("../server/src/config/startup");

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "interview buddy "));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "server"));
  for (const name of [".env.example", "server/.env.example"]) {
    fs.copyFileSync(path.join(__dirname, "..", name), path.join(root, name));
  }
  return root;
}

test("setup installs in both directories and never overwrites either local file", (t) => {
  const root = fixture(t);
  const calls = [];
  setup(root, (dir) => calls.push(dir));
  assert.deepEqual(calls, [root, path.join(root, "server")]);
  const files = [".env.local", "server/.env"].map((name) => path.join(root, name));
  for (const file of files) {
    assert.match(fs.readFileSync(file, "utf8"), /cpsc-491-90dd5/);
    fs.writeFileSync(file, "existing");
  }
  setup(root, () => {});
  for (const file of files) assert.equal(fs.readFileSync(file, "utf8"), "existing");
});

test("installation failure stops setup", (t) => {
  const root = fixture(t);
  assert.throws(
    () =>
      setup(root, () => {
        throw new Error("install");
      }),
    /install/,
  );
  assert.equal(fs.existsSync(path.join(root, ".env.local")), false);
});

test("web validation rejects placeholders and reports names only, accepts hosted /api", () => {
  const env = parseEnv(fs.readFileSync(path.join(__dirname, "../.env.example"), "utf8"));
  const fields = invalidWebSettings(env);
  assert.equal(fields.length, 5);
  for (const name of fields) env[name] = "configured";
  env.REACT_APP_FIREBASE_API_KEY = "x".repeat(39);
  assert.deepEqual(invalidWebSettings(env), []);
  env.REACT_APP_API_BASE_URL = "/api";
  assert.deepEqual(invalidWebSettings(env), []);
  env.REACT_APP_API_BASE_URL = "invalid";
  env.REACT_APP_FIREBASE_API_KEY = "bad";
  assert.deepEqual(invalidWebSettings(env), [
    "REACT_APP_FIREBASE_API_KEY",
    "REACT_APP_API_BASE_URL",
  ]);
  assert.equal(invalidWebSettings({}).length, 6);
});

test("backend requires a project and a usable port", () => {
  for (const id of ["", " ", "example-project-id", undefined]) {
    assert.throws(() => projectId({ FIREBASE_PROJECT_ID: id }), /FIREBASE_PROJECT_ID/);
  }
  assert.equal(projectId({ FIREBASE_PROJECT_ID: "demo-project" }), "demo-project");
  assert.equal(serverPort({}), 5001);
  assert.equal(serverPort({ PORT: "8080" }), 8080);
  for (const PORT of ["0", "65536", "abc"]) assert.throws(() => serverPort({ PORT }), /PORT/);
});

test("doctor detects missing or stale direct dependencies", (t) => {
  const root = fixture(t);
  fs.writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ dependencies: { demo: "1" } }),
  );
  fs.writeFileSync(
    path.join(root, "package-lock.json"),
    JSON.stringify({ packages: { "node_modules/demo": { version: "1" } } }),
  );
  assert.equal(installed(root), false);
  const dir = path.join(root, "node_modules/demo");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), '{"version":"2"}');
  assert.equal(installed(root), false);
});

test("doctor detects a loopback listener", async (t) => {
  const listener = net.createServer().listen(0, "localhost");
  t.after(() => listener.close());
  await once(listener, "listening");
  assert.equal(await available(listener.address().port), false);
});

test("Firebase probes only read and suppress token, document and error details", async () => {
  for (const code of ["auth/user-not-found", "auth/insufficient-permission"]) {
    const markers = [];
    const admin = {
      app: () => ({ options: { credential: { getAccessToken: async () => "private" } } }),
      auth: () => ({
        getUser: async () => {
          throw { code, message: "private" };
        },
      }),
    };
    const db = { doc: () => ({ get: async () => "private" }) };
    const ok = await verify({ admin, db }, (name) => markers.push(name));
    assert.equal(ok, code === "auth/user-not-found");
    assert.deepEqual(
      markers.sort(),
      ok ? ["Credentials", "Firebase Auth", "Firestore"] : ["Credentials", "Firestore"],
    );
  }
});

test("dev stops siblings on failure and both children on interrupt", () => {
  for (const interrupt of [true, false]) {
    const signals = new EventEmitter();
    const children = [];
    const launch = () => {
      const child = new EventEmitter();
      child.kill = (signal) => {
        child.stopped = signal;
      };
      children.push(child);
      return child;
    };
    supervise(
      [
        ["server", "api", 5001],
        [".", "web", 3000],
      ],
      launch,
      signals,
    );
    if (interrupt) signals.emit("SIGINT");
    else children[0].emit("exit", 2);
    assert.equal(signals.exitCode, interrupt ? 0 : 2);
    assert.equal(children[1].stopped, "SIGTERM");
    if (interrupt) assert.equal(children[0].stopped, "SIGTERM");
  }
});

test("failed credentials stop probing before Firebase reads", async () => {
  const markers = [];
  const credential = {
    getAccessToken: async () => {
      throw new Error("no credentials");
    },
  };
  const admin = { app: () => ({ options: { credential } }) };
  await assert.rejects(
    verify({ admin }, (name) => markers.push(name)),
    /no credentials/,
  );
  assert.deepEqual(markers, []);
});
