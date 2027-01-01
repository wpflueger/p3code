import { SERVER_EXIT_CODE_INCOMPATIBLE_DATABASE } from "@p3tools/contracts/desktopBootstrap";
import * as HostProcess from "@p3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as References from "effect/References";
import * as Runtime from "effect/Runtime";
import * as Schema from "effect/Schema";
import * as GlobalFlag from "effect/cli/GlobalFlag";

import * as ServerConfig from "../config.ts";
import { stopOnLauncherLoss } from "../launcherWatch.ts";
import { runServer } from "../serverStartup.ts";
import { type CliServerFlags, resolveServerConfig } from "./config.ts";
import { markServerRunning } from "./serverStop.ts";

class IncompatibleDatabaseError extends Schema.TaggedError<IncompatibleDatabaseError>()(
  "IncompatibleDatabaseError",
  { cause: Schema.Defect() },
) {
  override readonly [Runtime.errorExitCode] = SERVER_EXIT_CODE_INCOMPATIBLE_DATABASE;
  override get message() {
    return "This build cannot use the database's migration history.";
  }
}

// Untraced: a span that lasts the whole process would parent everything the server does.
export const runServerCommand = Effect.fnUntraced(
  function* (
    flags: CliServerFlags,
    _options?: {
      readonly startupPresentation?: ServerConfig.StartupPresentation;
      readonly forceAutoBootstrapProjectFromCwd?: boolean;
      readonly rejectRunningServer?: boolean;
    },
  ) {
    // First: a supervisor can also stop the server while it is still starting.
    yield* markServerRunning;
    const platform = yield* HostProcess.Platform;
    // Before config resolution, which claims a port and creates directories. serverStartup.ts loads
    // the application later, while the login shell runs. Windows has no login shell to wait for, and
    // loading modules beside its registry PATH read can use up that read's timeout.
    const [DatabaseMaintenance] = yield* Effect.promise(() =>
      Promise.all([
        import("../persistence/DatabaseMaintenance.ts"),
        platform === "win32" ? import("../server.ts") : undefined,
      ]),
    );
    const logLevel = yield* GlobalFlag.LogLevel;
    const config = yield* resolveServerConfig(flags, logLevel);
    const run = DatabaseMaintenance.withReclaimOnExit(
      config,
      runServer.pipe(Effect.provideService(ServerConfig.ServerConfig, config)),
    );
    return yield* stopOnLauncherLoss(run).pipe(
      Effect.catchTags({
        MigrationError: (cause) =>
          Effect.fail(cause.kind === "BadState" ? new IncompatibleDatabaseError({ cause }) : cause),
      }),
    );
  },
  Effect.provideService(References.LogToStderr, false),
);
