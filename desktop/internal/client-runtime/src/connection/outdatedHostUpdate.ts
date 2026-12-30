import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ServerSelfUpdateInput } from "@t3tools/contracts/server";
import * as Effect from "effect/Effect";
import { MarkedText } from "../errors/translatable.ts";
import * as Schema from "effect/Schema";
export class OutdatedHostUpdateError extends Schema.TaggedError<OutdatedHostUpdateError>()(
  "OutdatedHostUpdateError",
  {
    environmentId: Schema.String,
    message: Schema.String,
    i18nMessage: Schema.optionalKey(MarkedText),
  },
) {}
export type OutdatedHostUpdateStage = "downloading" | "installing" | "resuming";
export const updateOutdatedHost = (
  environmentId: EnvironmentId,
  _input: ServerSelfUpdateInput,
  _onStage: (stage: OutdatedHostUpdateStage) => Effect.Effect<void>,
) =>
  Effect.fail(
    new OutdatedHostUpdateError({ environmentId, message: "Updates are managed outside P3." }),
  );
