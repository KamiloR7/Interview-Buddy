const { spawn } = require("node:child_process");
const path = require("node:path");
const { localChecks } = require("./doctor.cjs");

function supervise(commands, launch = spawn, signals = process) {
  const children = new Set();
  let stopping = false;
  function stop(code) {
    if (stopping) return;
    stopping = true;
    signals.exitCode = code;
    for (const child of children) child.kill("SIGTERM");
    setTimeout(() => {
      for (const child of children) child.kill("SIGKILL");
    }, 4000).unref();
  }
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    signals.once(signal, () => stop(0));
  }
  // Run Node entry points directly so killing a shell cannot orphan either server.
  for (const [cwd, file, port] of commands) {
    try {
      const child = launch(process.execPath, [file], {
        cwd,
        stdio: "inherit",
        env: { ...process.env, PORT: String(port) },
      });
      children.add(child);
      child.once("error", () => stop(1));
      child.once("exit", (code) => {
        children.delete(child);
        if (!stopping) {
          console.error(file, "exited. Stopping both servers.");
          stop(code || 1);
        }
      });
    } catch {
      console.error("Could not launch", file);
      stop(1);
      break;
    }
  }
}

if (require.main === module) {
  localChecks()
    .then(({ ok, port, webPort }) => {
      if (!ok) {
        process.exitCode = 1;
        return;
      }
      const root = path.resolve(__dirname, "..");
      supervise([
        [path.join(root, "server"), "src/index.js", port],
        [root, "node_modules/react-scripts/scripts/start.js", webPort],
      ]);
    })
    .catch(() => {
      console.error("Check local configuration with npm run doctor.");
      process.exitCode = 1;
    });
}

module.exports = { supervise };
