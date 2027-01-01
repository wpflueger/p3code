import type { EnvironmentId, ProjectId } from "@p3tools/contracts/baseSchemas";
import { type ServerSettings } from "@p3tools/contracts/settings";

import type { EnvironmentServerConfig } from "./connection/presentation.ts";

/** An environment, or a project's checkout on one, that a settings page reads and writes. */
export interface SettingTarget {
  readonly environment: {
    readonly environmentId: EnvironmentId;
    readonly label: string;
    readonly serverConfig: EnvironmentServerConfig;
  };
  readonly projectId: ProjectId | null;
  readonly settings: ServerSettings;
}

/** What decides where a settings page may write. */
export interface SettingAccess {
  /** The checkouts of the selected project, or null for All projects. */
  readonly checkouts: ReadonlyArray<{
    readonly environmentId: EnvironmentId;
    readonly id: ProjectId;
    readonly workspaceRoot: string;
  }> | null;
  readonly canWrite: (environmentId: EnvironmentId) => boolean;
}
