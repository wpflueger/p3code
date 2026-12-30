import type { EnvironmentConnectionPhase } from "./connection/presentation.ts";

export interface AvailableCloudEnvironmentPresentation {
  readonly connectionError: string | null;
  readonly connectionErrorTraceId: string | null;
  readonly connectionState: EnvironmentConnectionPhase;
  readonly statusText: string;
  /** The same in a few words, for a list that has the full text behind a tap. */
  readonly summary: string;
}
