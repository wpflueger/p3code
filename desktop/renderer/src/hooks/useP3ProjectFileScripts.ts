import type { EnvironmentId } from "@p3tools/contracts/baseSchemas";
import {
  P3_PROJECT_FILE_NAME,
  type P3ProjectFile,
  type P3ProjectFileScript,
} from "@p3tools/contracts/p3ProjectFile";
import { parseP3ProjectFile } from "@p3tools/shared/p3ProjectFile";

import { useProjectFileQuery } from "~/components/files/projectFilesQueryState";

const NO_SCRIPTS: ReadonlyArray<P3ProjectFileScript> = [];

export interface P3ProjectFileState {
  status: "loading" | "missing" | "invalid" | "valid";
  file: P3ProjectFile | null;
  scripts: ReadonlyArray<P3ProjectFileScript>;
  refresh: () => void;
}

export function useP3ProjectFileState(
  environmentId: EnvironmentId,
  cwd: string | null,
): P3ProjectFileState {
  const query = useProjectFileQuery(environmentId, cwd ?? "", P3_PROJECT_FILE_NAME, cwd !== null);
  const contents = query.data && !query.data.truncated ? query.data.contents : null;
  const isPending = query.isPending;
  const refresh = query.refresh;
  if (contents === null) {
    return {
      status: isPending ? "loading" : "missing",
      file: null,
      scripts: NO_SCRIPTS,
      refresh,
    } as const;
  }
  const file = parseP3ProjectFile(contents);
  if (file === null) {
    return { status: "invalid", file: null, scripts: NO_SCRIPTS, refresh } as const;
  }
  return { status: "valid", file, scripts: file.scripts ?? NO_SCRIPTS, refresh } as const;
}
