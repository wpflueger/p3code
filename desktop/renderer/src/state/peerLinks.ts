import type { EnvironmentId } from "@p3tools/contracts/baseSchemas";
import * as Atom from "effect/reactivity/Atom";
// Historical records can reference another environment. P3 never resolves those links.
const noLinks: ReadonlyMap<EnvironmentId, string> = new Map();
export const offersLinkedEnvironmentsAtom = Atom.family((_environmentId: EnvironmentId) =>
  Atom.make(false),
);
export function getLinkedEnvironments(
  _environmentId: EnvironmentId | null,
  _wanted?: EnvironmentId,
) {
  return noLinks;
}
export function getPeerLinkHosts() {
  return [];
}
