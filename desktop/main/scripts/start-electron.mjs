import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

// A P3 launch from a T3 terminal must not inherit its server, profile, credentials or exporter.
for (const key of Object.keys(process.env)) {
  if (/^(T3CODE_|T3_|OTEL_|VITE_|ELECTRON_RUN_AS_NODE$)/i.test(key)) delete process.env[key];
}
Object.assign(process.env, {
  DO_NOT_TRACK: "1",
  T3CODE_TELEMETRY_ENABLED: "false",
  T3CODE_TELEMETRY_TIER: "off",
  T3CODE_OTEL_SDK_DISABLED: "true",
  T3CODE_DISABLE_AUTO_UPDATE: "true",
});

// The macOS launcher resolves its URL scheme at import time.
const { desktopDir, resolveElectronLaunchCommand } = await import("./electron-launcher.mjs");
for (const file of [
  "dist-electron/boot.cjs",
  "../backend/dist/bin.mjs",
  "../backend/dist/client/index.html",
]) {
  if (!NodeFS.existsSync(NodePath.join(desktopDir, file))) {
    throw new Error(
      "Missing P3 desktop bundle. Run vp run build:desktop from the repository root.",
    );
  }
}

const electronCommand = resolveElectronLaunchCommand(["."]);
const child = NodeChildProcess.spawn(electronCommand.electronPath, electronCommand.args, {
  stdio: "inherit",
  cwd: desktopDir,
});
child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exitCode = code ?? 0;
});
