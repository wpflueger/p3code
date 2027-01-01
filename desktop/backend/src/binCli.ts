import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NetService from "@p3tools/shared/Net";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as References from "effect/References";
import * as Runtime from "effect/Runtime";
import * as Command from "effect/cli/Command";
import * as FetchHttpClient from "effect/http/FetchHttpClient";

import packageJson from "../package.json" with { type: "json" };
import { sharedServerCommandFlags } from "./cli/serverFlags.ts";
import { runServerCommand } from "./cli/serverCommand.ts";
import { isServerRunning } from "./cli/serverStop.ts";
import {
  extendConnectionAttemptTimeout,
  keepOutboundFetchOnHttp1,
  trustSystemCertificates,
} from "./outboundHttp.ts";

const layerCliRuntime = Layer.mergeAll(
  NodeServices.layer,
  NodeCrypto.layer,
  NetService.layer,
  FetchHttpClient.layer,
);

export function runCli() {
  extendConnectionAttemptTimeout();
  keepOutboundFetchOnHttp1();
  trustSystemCertificates();
  // runMain treats SIGTERM like Ctrl-C and exits 130; a supervisor stopping the server is a clean exit.
  let terminated = false;
  const onSigterm = () => {
    terminated = true;
  };
  process.on("SIGTERM", onSigterm);

  const backend = Command.make("p3-backend", sharedServerCommandFlags).pipe(
    Command.withHandler((flags) => runServerCommand(flags, { rejectRunningServer: true })),
  );
  Command.run(backend, { version: packageJson.version }).pipe(
    Effect.scoped,
    Effect.provide(layerCliRuntime),
    // runMain reports a fatal error with console.log, which corrupts `--json` output on stdout.
    Effect.tapCause((cause) =>
      Cause.hasInterruptsOnly(cause) || !Runtime.getErrorReported(Cause.squash(cause))
        ? Effect.void
        : Effect.logError(cause).pipe(Effect.provideService(References.LogToStderr, true)),
    ),
    NodeRuntime.runMain({
      disableErrorReporting: true,
      teardown: (exit, onExit) => {
        process.removeListener("SIGTERM", onSigterm);
        if (
          terminated &&
          isServerRunning() &&
          Exit.isFailure(exit) &&
          Cause.hasInterruptsOnly(exit.cause)
        ) {
          return onExit(0);
        }
        return Runtime.defaultTeardown(exit, onExit);
      },
    }),
  );
}
