import { ProviderDriverKind } from "@p3tools/contracts/providerInstance";
import { resolveCommandPath } from "@p3tools/shared/shell";
import * as Effect from "effect/Effect";
import {
  AcpRegistryDriver,
  type AcpRegistryDriverEnv,
} from "@p3tools/provider-acp-registry/server/driver";
import { AntigravityDriver, type AntigravityDriverEnv } from "./Drivers/AntigravityDriver.ts";
import { ClaudeDriver, type ClaudeDriverEnv } from "./Drivers/ClaudeDriver.ts";
import { CodexDriver, type CodexDriverEnv } from "./Drivers/CodexDriver.ts";
import { CopilotDriver, type CopilotDriverEnv } from "@p3tools/provider-copilot/server";
import { CursorDriver, type CursorDriverEnv } from "@p3tools/provider-cursor/server";
import { FxDriver, type FxDriverEnv } from "@p3tools/provider-fx/server";
import { OpenCodeDriver, type OpenCodeDriverEnv } from "@p3tools/provider-opencode/server/driver";
import { MuseDriver, type MuseDriverEnv } from "@p3tools/provider-muse/server/driver";
import { PiDriver, type PiDriverEnv } from "@p3tools/provider-pi/server/driver";
import type {
  AnyProviderDriver,
  ProviderUsageReaderEnv,
} from "@p3tools/provider-core/server/driver";
import { KiroDriver, type KiroDriverEnv } from "@p3tools/provider-kiro/server";

export type BuiltInDriversEnv =
  | AcpRegistryDriverEnv
  | AntigravityDriverEnv
  | ClaudeDriverEnv
  | CodexDriverEnv
  | CopilotDriverEnv
  | CursorDriverEnv
  | FxDriverEnv
  | KiroDriverEnv
  | OpenCodeDriverEnv
  | PiDriverEnv
  | MuseDriverEnv;

export const BUILT_IN_DRIVERS: ReadonlyArray<AnyProviderDriver<BuiltInDriversEnv>> = [
  CodexDriver,
  ClaudeDriver,
  CursorDriver,
  FxDriver,
  OpenCodeDriver,
  CopilotDriver,
  AntigravityDriver,
  KiroDriver,
  PiDriver,
  MuseDriver,
  AcpRegistryDriver,
];

export type BuiltInUsageReadersEnv =
  | ProviderUsageReaderEnv<typeof ClaudeDriver>
  | ProviderUsageReaderEnv<typeof CodexDriver>
  | ProviderUsageReaderEnv<typeof OpenCodeDriver>
  | ProviderUsageReaderEnv<typeof AntigravityDriver>
  | ProviderUsageReaderEnv<typeof CursorDriver>
  | ProviderUsageReaderEnv<typeof PiDriver>
  | ProviderUsageReaderEnv<typeof CopilotDriver>
  | ProviderUsageReaderEnv<typeof MuseDriver>;

/** Order matters: aggregation keeps the first duplicate record. */
export const BUILT_IN_USAGE_DRIVERS: ReadonlyArray<
  AnyProviderDriver<BuiltInDriversEnv, BuiltInUsageReadersEnv>
> = [
  ClaudeDriver,
  CodexDriver,
  PiDriver,
  CopilotDriver,
  OpenCodeDriver,
  MuseDriver,
  AntigravityDriver,
  CursorDriver,
];

// A PATH match makes an optional adapter visible. Never execute a command to
// discover it (names like fx and pi can also belong to unrelated programs).
const optionalCommands = {
  githubCopilot: "copilot",
  opencode: "opencode",
  cursor: "cursor-agent",
  antigravity: "agy",
  kiro: "kiro-cli",
  pi: "pi",
  fx: "fx",
  muse: "muse",
};

export const discoverLocalProviders = Effect.fn("discoverLocalProviders")(function* (
  allowed: (kind: ProviderDriverKind) => boolean,
) {
  const matches = yield* Effect.forEach(
    Object.entries(optionalCommands),
    ([kind, command]) => {
      const driver = ProviderDriverKind.make(kind);
      if (!allowed(driver)) return Effect.succeed(null);
      return resolveCommandPath(command).pipe(
        Effect.map((file) => (file === null ? null : driver)),
      );
    },
    { concurrency: 4 },
  );
  return matches.filter((driver) => driver !== null);
});
