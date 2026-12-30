import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { vi } from "vite-plus/test";
const app = vi.hoisted(() => ({
  on: vi.fn(),
  off: vi.fn(),
  getGPUInfo: vi.fn(),
  commandLine: { appendSwitch: vi.fn() },
}));
vi.mock("electron", () => ({ app, protocol: { registerSchemesAsPrivileged: vi.fn() } }));
import { DesktopPreReadyElectronOptions, layer } from "./DesktopPreReadyPlatform.ts";
it.effect("configures GPU recovery without modifying desktop registrations", () =>
  Effect.gen(function* () {
    const options = yield* DesktopPreReadyElectronOptions;
    yield* options.completeForwardedLaunch;
    assert.equal(app.on.mock.calls[0]?.[0], "child-process-gone");
    assert.equal(app.commandLine.appendSwitch.mock.calls.length, 0);
  }).pipe(Effect.provide(layer)),
);
