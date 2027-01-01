import type { ProviderDriverKind, ProviderInstanceId } from "@p3tools/contracts/providerInstance";
import type { ServerProvider } from "@p3tools/contracts/server";
import type * as Stream from "effect/Stream";
import type { ManagedServerProvider } from "@p3tools/provider-core/server/snapshot";

export type ProviderSnapshotSource = {
  readonly instanceId: ProviderInstanceId;
  readonly driverKind: ProviderDriverKind;
  readonly getSnapshot: ManagedServerProvider["getSnapshot"];
  readonly refresh: ManagedServerProvider["refresh"];
  readonly streamChanges: Stream.Stream<ServerProvider>;
};
