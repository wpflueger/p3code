import * as NodeUtil from "node:util";
import { DEFAULT_SIGNAL_EXPORT } from "@t3tools/shared/observability";
import * as OtelEnvironment from "@t3tools/shared/otelEnvironment";
import { DesktopBackendBootstrap } from "@t3tools/contracts/desktopBootstrap";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as LogLevel from "effect/LogLevel";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";
import * as SchemaTransformation from "effect/SchemaTransformation";
import * as CliError from "effect/cli/CliError";
import { readBootstrapEnvelope } from "../bootstrap.ts";
import * as ServerConfig from "../config.ts";
import { resolveBaseDir } from "../os-jank.ts";
const traceFileConfig = Config.String("T3CODE_TRACE_FILE").pipe(
  Config.option,
  Config.map(Option.getOrUndefined),
);
const traceMaxFilesConfig = Config.Int("T3CODE_TRACE_MAX_FILES").pipe(Config.withDefault(10));
// `--log-level` takes lowercase names and `warning`; the env vars accept the same spellings.
const logLevelsByName = new Map<string, LogLevel.LogLevel>([
  ...LogLevel.values.map((level) => [level.toLowerCase(), level] as const),
  ["warning", "Warn"],
]);
const LogLevelFromString = Schema.String.pipe(
  Schema.decodeTo(
    Schema.Literals(LogLevel.values),
    SchemaTransformation.transformEffect({
      decode: (value) => {
        const level = logLevelsByName.get(value.trim().toLowerCase());
        return level === undefined
          ? Effect.fail(
              new SchemaIssue.InvalidValue({
                message: `Invalid log level. Use one of: ${[...logLevelsByName.keys()].join(", ")}.`,
              }),
            )
          : Effect.succeed(level);
      },
      encode: Effect.succeed,
    }),
  ),
);
const EnvServerConfig = Config.all({
  logLevel: Config.schema(LogLevelFromString, "T3CODE_LOG_LEVEL").pipe(Config.withDefault("Info")),
  traceMinLevel: Config.schema(LogLevelFromString, "T3CODE_TRACE_MIN_LEVEL").pipe(
    Config.withDefault("Info"),
  ),
  traceTimingEnabled: Config.Boolean("T3CODE_TRACE_TIMING_ENABLED").pipe(Config.withDefault(true)),
  traceFile: traceFileConfig,
  traceMaxBytes: Config.Int("T3CODE_TRACE_MAX_BYTES").pipe(Config.withDefault(10 * 1024 * 1024)),
  traceMaxFiles: traceMaxFilesConfig,
  traceBatchWindowMs: Config.Int("T3CODE_TRACE_BATCH_WINDOW_MS").pipe(Config.withDefault(1_000)),
});
export interface CliServerFlags {
  readonly bootstrapFd: number;
}
export const resolveServerConfig = Effect.fn("config.resolveServerConfig")(function* (
  flags: CliServerFlags,
  cliLogLevel: Option.Option<LogLevel.LogLevel>,
) {
  const env = yield* EnvServerConfig;
  const path = yield* Path.Path;
  const fs = yield* FileSystem.FileSystem;
  const bootstrap = Option.getOrUndefined(
    yield* readBootstrapEnvelope(DesktopBackendBootstrap, flags.bootstrapFd),
  );
  if (
    flags.bootstrapFd !== 3 ||
    !bootstrap ||
    bootstrap.mode !== "desktop" ||
    !bootstrap.port ||
    !bootstrap.t3Home ||
    !bootstrap.desktopBootstrapSecret ||
    !bootstrap.desktopBootstrapToken
  ) {
    return yield* Effect.die(new Error("Missing private desktop bootstrap."));
  }
  const mode = "desktop";
  const baseDir = yield* resolveBaseDir(bootstrap.t3Home);
  const cwd = path.resolve(process.cwd());
  const derivedPaths = yield* ServerConfig.deriveServerPaths(baseDir, undefined, {
    baseDirIsExplicit: true,
  });
  const serverTracePath = derivedPaths.serverTracePath;
  {
    yield* fs.makeDirectory(cwd, { recursive: true }).pipe(
      Effect.andThen(ServerConfig.ensureServerDirectories(derivedPaths)),
      Effect.andThen(fs.makeDirectory(path.dirname(serverTracePath), { recursive: true })),
      // The system error under a PlatformError has the folder and the reason.
      Effect.catchTags({
        PlatformError: (error) => {
          const { code, errno, path: folder } = (error.cause ?? {}) as NodeJS.ErrnoException;
          const reason = errno
            ? ` ${folder}: ${NodeUtil.getSystemErrorMessage(errno)} (${code})`
            : "";
          return new CliError.UserError({
            cause: error,
            userMessage: `Could not create the folder${reason}. Check the path and its permissions, or choose another folder.`,
          });
        },
      }),
    );
  }
  const startupPresentation = "headless";
  const noBrowser = true;
  const desktopBootstrapToken = bootstrap?.desktopBootstrapToken;
  const desktopBootstrapSecret = bootstrap?.desktopBootstrapSecret;
  const desktopReadinessSecret = bootstrap?.desktopReadinessSecret;
  const shellEnvironmentPrepared = bootstrap?.shellEnvironmentPrepared;
  const desktopTelemetryFd = bootstrap?.desktopTelemetryFd;
  const desktopTelemetryControlFd = bootstrap?.desktopTelemetryControlFd;
  const desktopBrowserFd = bootstrap?.desktopBrowserFd;
  const desktopBrowserControlFd = bootstrap?.desktopBrowserControlFd;
  const resourceMonitorPath = bootstrap?.resourceMonitorPath;
  const autoBootstrapProjectFromCwd = false;
  const logWebSocketEvents = false;
  const tailscaleServeEnabled = false;
  const tailscaleServePort = 443;
  const staticDir = yield* ServerConfig.resolveStaticDir();
  const host = "127.0.0.1";
  const port = bootstrap.port;
  const logLevel = Option.getOrElse(cliLogLevel, () => env.logLevel);
  const signalExport = DEFAULT_SIGNAL_EXPORT;
  const otel = OtelEnvironment.none;
  const config: ServerConfig.ServerConfig["Service"] = {
    logLevel,
    traceMinLevel: env.traceMinLevel,
    traceTimingEnabled: env.traceTimingEnabled,
    traceBatchWindowMs: env.traceBatchWindowMs,
    traceMaxBytes: env.traceMaxBytes,
    traceMaxFiles: env.traceMaxFiles,
    otlpTracesUrl: undefined,
    otlpMetricsUrl: undefined,
    otlpLogsUrl: undefined,
    otlpTracesExport: signalExport,
    otlpMetricsExport: signalExport,
    otlpLogsExport: signalExport,
    otelEnvironment: otel,
    mode,
    port,
    cwd,
    baseDir,
    ...derivedPaths,
    serverTracePath,
    host,

    loopbackByDefault: true,
    staticDir,
    devUrl: undefined,

    devAllowedOrigins: [],
    noBrowser,
    startupPresentation,
    desktopBootstrapToken,
    ...(desktopBootstrapSecret === undefined ? {} : { desktopBootstrapSecret }),
    ...(desktopReadinessSecret === undefined ? {} : { desktopReadinessSecret }),
    ...(shellEnvironmentPrepared === undefined ? {} : { shellEnvironmentPrepared }),
    desktopTelemetryFd,
    desktopTelemetryControlFd,

    desktopBrowserFd,
    desktopBrowserControlFd,
    resourceMonitorPath,
    autoBootstrapProjectFromCwd,
    logWebSocketEvents,
    tailscaleServeEnabled,
    tailscaleServePort,
  };
  return config;
});
