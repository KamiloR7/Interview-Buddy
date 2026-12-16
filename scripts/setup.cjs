const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function install(cwd) {
  // npm_execpath points to npm-cli.js, including on Windows.
  execFileSync(process.execPath, [process.env.npm_execpath, "ci"], {
    cwd,
    stdio: "inherit",
  });
}

function setup(root, run = install) {
  for (const dir of [root, path.join(root, "server")]) run(dir);
  for (const [template, target] of [
    [".env.example", ".env.local"],
    ["server/.env.example", "server/.env"],
  ]) {
    try {
      fs.writeFileSync(path.join(root, target), fs.readFileSync(path.join(root, template)), {
        flag: "wx",
        mode: 0o600,
      });
      console.log("Created", target);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      console.log("Kept existing", target);
    }
  }
  console.log(
    "Follow RUN_PROJECT.md to configure .env.local and individual ADC, then run npm run doctor.",
  );
}

if (require.main === module) {
  if (process.versions.node.split(".")[0] !== "24") {
    console.error("Use Node.js 24 with npm 11, then rerun npm run setup.");
    process.exitCode = 1;
  } else {
    try {
      setup(path.resolve(__dirname, ".."));
    } catch {
      console.error("Setup failed. Check npm ci output and local file permissions, then retry.");
      process.exitCode = 1;
    }
  }
}
module.exports = { setup };
