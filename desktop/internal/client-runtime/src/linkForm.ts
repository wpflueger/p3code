import type { AuthMcpClientAccess } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";

/** What someone filled in to link a machine. The pairing code is a credential and is not kept here. */
export interface LinkDraft {
  /** An environment id, `ANOTHER_ADDRESS`, or null until picked. */
  readonly choice: string | null;
  readonly address: string;
  readonly access: AuthMcpClientAccess;
  /** The link being renewed, for a machine this app doesn't know. */
  readonly renews?: {
    readonly environmentId: EnvironmentId;
    readonly label: string;
    readonly urls: ReadonlyArray<string>;
  };
}
