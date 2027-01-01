/** @public Loads the desktop backend for startup and the package probe without starting it. */
export const loadDesktopBackend = () => import("./binCli.ts");

// Desktop child process and private agent workers only.
if (import.meta.main) {
  process.stdout.on("error", () => {});
  process.stderr.on("error", () => {});
  if (process.argv[2] === "__process-launcher") {
    const { run } = await import("@effect/platform-node-shared/NodeChildProcessProxy");
    run();
  } else {
    const { runCliCommand } = await import("./binMain.ts");
    await runCliCommand(loadDesktopBackend);
  }
}
