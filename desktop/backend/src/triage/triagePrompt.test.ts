import { assert, it } from "@effect/vitest";

import { buildTriageSeedPrompt } from "./triagePrompt.ts";

it("keeps support instructions local and directs drafts only to P3", () => {
  const prompt = buildTriageSeedPrompt("context.md");
  assert.deepEqual(prompt.match(/https?:\/\/[\w./-]+/g), [
    "https://github.com/wpflueger/p3code/issues",
  ]);
  assert.notMatch(prompt, /wpflueger|gh api|git clone|raw\.githubusercontent/);
});
