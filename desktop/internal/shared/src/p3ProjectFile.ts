import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";

import { P3ProjectFile } from "@p3tools/contracts/p3ProjectFile";

import { fromLenientJson } from "./schemaJson.ts";

export const P3ProjectFileFromJson = fromLenientJson(P3ProjectFile);

const decodeP3ProjectFile = Schema.decodeExit(P3ProjectFileFromJson);

export function parseP3ProjectFile(contents: string): P3ProjectFile | null {
  const decoded = decodeP3ProjectFile(contents);
  return Exit.isSuccess(decoded) ? decoded.value : null;
}
