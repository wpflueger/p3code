import { enableCliCompileCache } from "./cliCompileCache.ts";

// Packaged builds load this graph with require(esm): top-level await anywhere in it breaks them.
// ACP agents spawn `acp-mcp-bridge` per session and `acp-mcp-call` per tool call, so those fast
// paths dispatch before the full CLI module graph (seconds of evaluation) loads.
export async function runCliCommand(
  loadDesktopBackend: () => Promise<typeof import("./binCli.ts")>,
) {
  const command = process.argv[2];
  // Install the socket guards before importing code that can open outbound connections.
  // Fast paths such as the Cursor SDK worker never reach runCli, so they need these here too.
  const { extendConnectionAttemptTimeout, ignoreMacosTypeOfServiceEinval } =
    await import("./outboundHttp.ts");
  ignoreMacosTypeOfServiceEinval();
  extendConnectionAttemptTimeout();
  if (command === "__remove-worktree-contents") {
    const { removeWorktreeContents } = await import("./vcs/worktreeContentsWorker.ts");
    removeWorktreeContents(process.argv[3]!, process.argv[4]!, Number(process.argv[5]));
  } else if (command === "__remove-rebuildable-folders") {
    const { removeRebuildableFolders } = await import("./vcs/worktreeContentsWorker.ts");
    const { text } = await import("node:stream/consumers");
    // A worktree can hold more folders than fit in a Windows command line.
    removeRebuildableFolders(JSON.parse(await text(process.stdin)) as string[]);
  } else if (command === "__document-text") {
    const { extractOfficeText } = await import("./provider/officeText.ts");
    try {
      process.stdout.write(await extractOfficeText(process.argv[3]!, process.argv[4]!));
    } catch (error) {
      if (error instanceof Error && "code" in error && /^E[A-Z0-9]+$/.test(String(error.code))) {
        throw error;
      }
      // Exit 2 identifies document rejections; OS and process failures remain retryable.
      process.exitCode = 2;
    }
  } else if (command === "__managed-chatgpt-token") {
    const { runManagedChatGptTokenCli } = await import("./cli/managedChatGptToken.ts");
    await runManagedChatGptTokenCli(process.argv.slice(3));
  } else if (command === "acp-mcp-bridge" || command === "acp-mcp-call") {
    // Spawned per ACP session and per fallback tool call, so reuse the compiled Effect chunks.
    enableCliCompileCache();
    const { runAcpMcpCliFastPath } = await import("./mcp/AcpMcpStdioBridge.ts");
    await runAcpMcpCliFastPath(command, process.argv.slice(3));
  } else if (command === "__shell-open") {
    const { runWindowsShellOpenWorker } = await import("./process/windowsShellOpenWorker.ts");
    runWindowsShellOpenWorker();
  } else if (command === "__cursor-sdk-worker") {
    const [NodeServices, { runCursorSdkWorker }] = await Promise.all([
      import("@effect/platform-node/NodeServices"),
      import("@p3tools/provider-cursor/server/worker"),
    ]);
    await runCursorSdkWorker(NodeServices.layer);
  } else {
    if (command !== "--bootstrap-fd" || process.argv[3] !== "3" || process.argv.length !== 4) {
      throw new Error("Start P3 Code from the desktop application.");
    }
    enableCliCompileCache();
    // Windows desktop launches without stdin; attach before reading, except on fast paths using pipes.
    const { attachConsoleStdin } = await import("./cli/consoleStdin.ts");
    attachConsoleStdin();
    const importStart = performance.now();
    const { runCli } = await loadDesktopBackend();
    if (process.env.P3CODE_STARTUP_PROFILE_DIR) {
      performance.measure("server.import.binCli", { start: importStart });
    }
    runCli();
  }
}
