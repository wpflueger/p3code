import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Electron from "electron";
import * as ElectronProtocol from "../electron/ElectronProtocol.ts";
// Chromium aborts this process, and the server with it, once the GPU process keeps crashing in the last
// fallback mode. The switch also stops the fallback to software rendering, so it must wait for that mode.
function keepAliveAfterLastGpuFallback(_event: Electron.Event, details: Electron.Details): void {
  if (details.type !== "GPU") return;
  // Rejects only in the last mode, where Chromium blocks GPU access. Feature statuses can't tell: they
  // read as disabled in software GL too until its GPU process has started.
  Electron.app.getGPUInfo("basic").catch(() => {
    Electron.app.off("child-process-gone", keepAliveAfterLastGpuFallback);
    Electron.app.commandLine.appendSwitch("disable-gpu-process-crash-limit");
  });
}
export class DesktopPreReadyElectronOptions extends Context.Service<
  DesktopPreReadyElectronOptions,
  {
    /** Call before a launch that lost the single-instance lock exits, which it does before ready. */
    readonly completeForwardedLaunch: Effect.Effect<void>;
  }
>()("@t3tools/desktop/app/DesktopPreReadyPlatform/DesktopPreReadyElectronOptions") {}
const make = Effect.sync((): DesktopPreReadyElectronOptions["Service"] => {
  Electron.app.on("child-process-gone", keepAliveAfterLastGpuFallback);
  return {
    completeForwardedLaunch: Effect.void,
  };
}).pipe(Effect.withSpan("desktop.electron.configureBeforeReady"));
// Complete scheme privileges and switches before later layers can observe app readiness.
export const layer = Layer.mergeAll(
  ElectronProtocol.layerSchemePrivileges,
  Layer.effect(DesktopPreReadyElectronOptions, make),
);
