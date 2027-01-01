import * as Option from "effect/Option";

export type JoinPath = (first: string, ...segments: string[]) => string;

function normalizeConfiguredBaseDir(p3Home: Option.Option<string>): Option.Option<string> {
  if (Option.isNone(p3Home)) {
    return Option.none();
  }
  const trimmed = p3Home.value.trim();
  return trimmed.length > 0 ? Option.some(trimmed) : Option.none();
}

export function resolveDesktopBaseDir(input: {
  readonly homeDirectory: string;
  readonly joinPath: JoinPath;
  readonly p3Home: Option.Option<string>;
}): string {
  const configured = normalizeConfiguredBaseDir(input.p3Home);
  if (Option.isNone(configured)) return input.joinPath(input.homeDirectory, ".p3");
  const baseDir = configured.value;
  // Same rule as the server's resolveBaseDir, or the two would keep their state in different folders.
  if (baseDir === "~") return input.homeDirectory;
  if (baseDir.startsWith("~/") || baseDir.startsWith("~\\")) {
    return input.joinPath(input.homeDirectory, baseDir.slice(2));
  }
  return baseDir;
}

export function resolveDesktopStateDir(input: {
  readonly baseDir: string;
  readonly isDevelopment: boolean;
  readonly joinPath: JoinPath;
  readonly p3Home: Option.Option<string>;
}): string {
  const useDevSubdir =
    input.isDevelopment && Option.isNone(normalizeConfiguredBaseDir(input.p3Home));
  return input.joinPath(input.baseDir, useDevSubdir ? "dev" : "userdata");
}
