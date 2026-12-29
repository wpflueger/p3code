import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { BUNDLED_MODEL_MANIFEST, layer, ModelManifest } from "./ModelManifest.ts";

it.effect("every catalog refresh works without an HTTP client or disk cache", () =>
  Effect.gen(function* () {
    const catalog = yield* ModelManifest;
    yield* catalog.refreshInBackground;
    for (const read of [
      catalog.current,
      catalog.refresh,
      catalog.forceRefresh,
      catalog.refreshOnDemand,
    ]) {
      assert.strictEqual(yield* read, BUNDLED_MODEL_MANIFEST);
    }
  }).pipe(Effect.provide(layer)),
);
