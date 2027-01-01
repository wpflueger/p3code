import * as NodeOS from "node:os";

import { TRIAGE_PROMPT_FILE_NAME } from "@p3tools/contracts/server";
import * as HostProcess from "@p3tools/shared/HostProcess";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import packageJson from "../../package.json" with { type: "json" };
import { buildTriageSeedPrompt } from "./triagePrompt.ts";

export const writeTriageSession = Effect.fn("triage.writeTriageSession")(function* (
  stateDir: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const now = yield* DateTime.now;
  const sessionDir = path.join(
    stateDir,
    "triage",
    DateTime.formatIso(now).replaceAll(":", "-").replace(".", "-"),
  );
  yield* fs.makeDirectory(sessionDir, { recursive: true });

  const contextFilePath = path.join(sessionDir, "context.md");
  yield* fs.writeFileString(
    contextFilePath,
    `P3 desktop build ${packageJson.version} on ${yield* HostProcess.Platform} ${NodeOS.release()} ${yield* HostProcess.Architecture}\n`,
  );

  const promptFilePath = path.join(sessionDir, TRIAGE_PROMPT_FILE_NAME);
  yield* fs.writeFileString(promptFilePath, buildTriageSeedPrompt(contextFilePath));

  return { sessionDir, contextFilePath, promptFilePath };
});
