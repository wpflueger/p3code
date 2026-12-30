import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { VcsDiscoveryItem } from "@t3tools/contracts/sourceControl";
import { type MatrixRow } from "./environmentMatrix.ts";

export interface VersionControlRow extends MatrixRow {
  readonly kind: string;
  /** What each environment reported, for the row's details. */
  readonly items: ReadonlyMap<EnvironmentId, VcsDiscoveryItem>;
}
