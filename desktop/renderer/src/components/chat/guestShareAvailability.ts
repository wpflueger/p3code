import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import * as Atom from "effect/reactivity/Atom";
export const canShareWithGuestAtom = Atom.family((_environmentId: EnvironmentId) =>
  Atom.make(false),
);
