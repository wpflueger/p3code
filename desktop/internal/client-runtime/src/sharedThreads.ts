import type { EnvironmentId } from "@p3tools/contracts/baseSchemas";
import type { GuestShareListResult } from "@p3tools/contracts/guestShare";

type GuestShare = GuestShareListResult["shares"][number];

/** A thread with a guest link that still works. */
export interface SharedThread extends GuestShare {
  readonly key: string;
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly canStop: boolean;
}

/** A connected environment whose shared threads couldn't be read. */
export interface UnreadSharedThreads {
  readonly environmentId: EnvironmentId;
  readonly label: string;
  readonly error: unknown;
  readonly retrying: boolean;
}

export interface SharedThreads {
  readonly threads: ReadonlyArray<SharedThread>;
  readonly unread: ReadonlyArray<UnreadSharedThreads>;
}
